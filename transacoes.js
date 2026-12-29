// Lançamentos: criar, editar, parcelas, recorrência, importar e confirmar/apagar.
// ==========================================
// LANÇAMENTOS (NOVO, EDIÇÃO, PARCELAS E RECORRÊNCIA)
// ==========================================

function openNewTxModal() { 
  editingTxId = null;
  const modalTitle = document.getElementById('modalTxTitle');
  if (modalTitle) modalTitle.innerText = "Novo Lançamento";

  const txDate = document.getElementById('txDate');
  if (txDate) txDate.value = new Date().toISOString().split('T')[0];

  document.getElementById('txDesc').value = '';
  document.getElementById('txAmount').value = '';
  
  const subCatEl = document.getElementById('txSubCat');
  if (subCatEl) subCatEl.value = 'Transporte';

  const recEl = document.getElementById('txRecorrente');
  if (recEl) recEl.checked = false;

  const destinoEl = document.getElementById('txDestinoMeta');
  if (destinoEl) destinoEl.value = '';

  selecionarTipoTx('EXPENSE');
  document.getElementById('newTxModal').classList.remove('hidden'); 
}

function openEditTransaction(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;

  editingTxId = id;
  const modalTitle = document.getElementById('modalTxTitle');
  if (modalTitle) modalTitle.innerText = "Editar Lançamento";

  document.getElementById('txDesc').value = tx.desc;
  document.getElementById('txAmount').value = tx.amount;
  document.getElementById('txDate').value = tx.date || '';
  
  const subCatEl = document.getElementById('txSubCat');
  if (subCatEl) subCatEl.value = tx.subCat || 'Transporte';

  const isIncome = tx.type === 'INCOME' || tx.cat === 'Salário' || tx.cat === 'Renda Extra';
  selecionarTipoTx(isIncome ? 'INCOME' : 'EXPENSE');

  const destinoEl = document.getElementById('txDestinoMeta');
  if (destinoEl) destinoEl.value = isIncome ? (tx.destinoMeta || '') : '';

  const paymentMethodEl = document.getElementById('txPaymentMethod');
  if (paymentMethodEl) paymentMethodEl.value = tx.paymentMethod || 'PIX';

  const tipoCartaoEl = document.getElementById('txTipoCartao');
  if (tipoCartaoEl) tipoCartaoEl.value = tx.tipoCartao || 'AVista';
  
  toggleParcelasUI();

  const containerRec = document.getElementById('containerRecorrencia');
  if (containerRec) containerRec.classList.add('hidden');

  setTimeout(() => {
    document.getElementById('txCat').value = tx.cat;
  }, 50);

  document.getElementById('newTxModal').classList.remove('hidden');
}

function closeNewTxModal() { 
  document.getElementById('newTxModal').classList.add('hidden'); 
  editingTxId = null;
}

function isMetodoCartao(metodo) {
  return metodo === 'Cartão de Crédito' || (typeof metodo === 'string' && metodo.startsWith('Cartão: '));
}

function toggleParcelasUI() {
  const paymentMethod = document.getElementById('txPaymentMethod').value;
  const container = document.getElementById('containerParcelas');
  const avisoEl = document.getElementById('avisoFechamentoCartao');
  const recEl = document.getElementById('txRecorrente');

  if (isMetodoCartao(paymentMethod)) {
    container.classList.remove('hidden');
    if (recEl && recEl.checked) {
      recEl.checked = false;
    }

    if (paymentMethod.startsWith('Cartão: ')) {
      const nomeCartao = paymentMethod.replace('Cartão: ', '');
      const cartaoObj = (currentWorkspace.cartoes || []).find(c => c.nome === nomeCartao);
      const dateStr = document.getElementById('txDate').value;
      if (cartaoObj && dateStr) {
        const diaCompra = parseInt(dateStr.split('-')[2], 10);
        if (diaCompra >= cartaoObj.fechamento) {
          avisoEl.innerText = `ℹ️ Fatura fechada (dia ${cartaoObj.fechamento}). A 1ª parcela cairá no próximo mês!`;
          avisoEl.classList.remove('hidden');
        } else {
          avisoEl.innerText = `✓ Fatura aberta (fecha dia ${cartaoObj.fechamento}). Cai neste mês.`;
          avisoEl.classList.remove('hidden');
        }
      } else {
        avisoEl.classList.add('hidden');
      }
    } else {
      avisoEl.classList.add('hidden');
    }
  } else {
    container.classList.add('hidden');
    document.getElementById('txTipoCartao').value = 'AVista';
    toggleNumeroParcelas();
  }
}

function toggleNumeroParcelas() {
  const tipo = document.getElementById('txTipoCartao').value;
  const containerNum = document.getElementById('containerNumParcelas');
  if (tipo === 'Parcelado') {
    containerNum.classList.remove('hidden');
  } else {
    containerNum.classList.add('hidden');
  }
}

function toggleRecorrenciaUI() {
  const recEl = document.getElementById('txRecorrente');
  if (recEl && recEl.checked) {
    const tipoCartaoEl = document.getElementById('txTipoCartao');
    if (tipoCartaoEl && tipoCartaoEl.value === 'Parcelado') {
      tipoCartaoEl.value = 'AVista';
      toggleNumeroParcelas();
    }
  }
}

document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'txDate') {
    toggleParcelasUI();
  }
});

async function handleSaveTransaction(e) {
  e.preventDefault();
  const radioChecked = document.querySelector('input[name="txType"]:checked');
  const type = radioChecked ? radioChecked.value : 'EXPENSE';
  const descOriginal = document.getElementById('txDesc').value.trim();
  const amountTotal = parseFloat(document.getElementById('txAmount').value);
  const dateStr = document.getElementById('txDate').value; 
  const cat = document.getElementById('txCat').value;
  
  const subCat = type === 'INCOME' ? '' : (document.getElementById('txSubCat')?.value || 'Outros');
  const destinoMeta = type === 'INCOME' ? (document.getElementById('txDestinoMeta')?.value || '') : '';
  const paymentMethod = document.getElementById('txPaymentMethod').value;
  const ehCartao = isMetodoCartao(paymentMethod);
  const ehRecorrente = !editingTxId && type === 'EXPENSE' && document.getElementById('txRecorrente')?.checked;

  const tipoCartao = ehCartao ? document.getElementById('txTipoCartao').value : 'AVista';
  let qtdParcelas = 1;
  if (ehCartao && tipoCartao === 'Parcelado') {
    qtdParcelas = parseInt(document.getElementById('txQtdParcelas').value, 10) || 1;
    if (qtdParcelas < 1) qtdParcelas = 1;
  }

  const partesData = dateStr.split('-');
  let anoBase = parseInt(partesData[0], 10);
  let mesIndexBase = parseInt(partesData[1], 10) - 1;
  const diaOriginal = partesData[2] || '01';
  const diaNum = parseInt(diaOriginal, 10);

  let offsetMesFatura = 0;
  if (!editingTxId && paymentMethod.startsWith('Cartão: ')) {
    const nomeCartao = paymentMethod.replace('Cartão: ', '');
    const cartaoObj = (currentWorkspace.cartoes || []).find(c => c.nome === nomeCartao);
    if (cartaoObj && diaNum >= cartaoObj.fechamento) {
      offsetMesFatura = 1;
    }
  }

  try {
    const batch = db.batch();

    if (editingTxId) {
      const txData = {
        desc: descOriginal,
        amount: amountTotal,
        type, cat, subCat, destinoMeta, paymentMethod, tipoCartao,
        month: `${mesesNomes[mesIndexBase]} ${anoBase}`,
        date: dateStr,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      await executarOperacaoFirestore(db.collection('transacoes').doc(editingTxId).update(txData));
      showToast("Lançamento atualizado!");
    } else if (ehRecorrente) {
      const groupId = 'ass_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
      for (let i = 0; i < 12; i++) {
        let mesCalculadoIndex = mesIndexBase + offsetMesFatura + i;
        let anoCalculado = anoBase + Math.floor(mesCalculadoIndex / 12);
        mesCalculadoIndex = mesCalculadoIndex % 12;

        const mesStringFinal = `${mesesNomes[mesCalculadoIndex]} ${anoCalculado}`;
        const mesNumStr = String(mesCalculadoIndex + 1).padStart(2, '0');
        const dataParcelaStr = `${anoCalculado}-${mesNumStr}-${diaOriginal}`;

        const novoDocRef = db.collection('transacoes').doc();
        batch.set(novoDocRef, {
          desc: `${descOriginal} (Assinatura)`,
          amount: amountTotal,
          type, cat, subCat, destinoMeta, paymentMethod, tipoCartao,
          month: mesStringFinal,
          date: dataParcelaStr,
          confirmado: false,
          parcelaGroupId: groupId,
          userId: '',
          userEmail: '',
          workspaceId: currentWorkspace.id,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      }
      await executarOperacaoFirestore(batch.commit());
      showToast("Assinatura gerada para os próximos 12 meses!");
    } else {
      const parcelaGroupId = qtdParcelas > 1 ? ('grp_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)) : null;

      for (let i = 0; i < qtdParcelas; i++) {
        let mesCalculadoIndex = mesIndexBase + offsetMesFatura + i;
        let anoCalculado = anoBase + Math.floor(mesCalculadoIndex / 12);
        mesCalculadoIndex = mesCalculadoIndex % 12;

        const mesStringFinal = `${mesesNomes[mesCalculadoIndex]} ${anoCalculado}`;
        const mesNumStr = String(mesCalculadoIndex + 1).padStart(2, '0');
        const dataParcelaStr = `${anoCalculado}-${mesNumStr}-${diaOriginal}`;

        const valorParcela = Math.round((amountTotal / qtdParcelas) * 100) / 100;
        const descFinal = qtdParcelas > 1 ? `${descOriginal} (${i + 1}/${qtdParcelas})` : descOriginal;

        const novoDocRef = db.collection('transacoes').doc();
        batch.set(novoDocRef, {
          desc: descFinal,
          amount: valorParcela,
          type, cat, subCat, destinoMeta, paymentMethod, tipoCartao,
          month: mesStringFinal,
          date: dataParcelaStr,
          confirmado: false,
          parcelaGroupId: parcelaGroupId,
          userId: '',
          userEmail: '',
          workspaceId: currentWorkspace.id,
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      }
      await executarOperacaoFirestore(batch.commit());
      showToast(qtdParcelas > 1 ? `Compra em ${qtdParcelas}x gerada com sucesso!` : "Lançamento guardado!");
    }

    // Se este lançamento estourar uma meta, o próximo renderAll avisa.
    avisarEstouroMeta = true;
    closeNewTxModal();
    document.getElementById('txForm').reset();
    toggleParcelasUI();
    editingTxId = null;

  } catch (err) {
    console.error("Erro ao salvar transação:", err);
    showToast("Erro ao guardar o lançamento.", "error");
  }
}

async function toggleConfirmTransaction(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;

  const novoStatus = !tx.confirmado;
  try {
    await executarOperacaoFirestore(
      db.collection('transacoes').doc(id).update({
        confirmado: novoStatus,
        userId: novoStatus ? currentUser.id : '',
        userEmail: novoStatus ? currentUser.email : '',
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      })
    );
    // Confirmar pode estourar uma meta: o próximo renderAll avisa.
    if (novoStatus) avisarEstouroMeta = true;
    showToast(novoStatus ? "Lançamento confirmado!" : "Marcado como pendente.", "info");
  } catch (err) {
    showToast("Erro ao alterar status.", "error");
  }
}

async function confirmarTodosPendentes() {
  const pendentesDoMes = transactions.filter(t => t.month === activeMonth && t.confirmado !== true);
  if (pendentesDoMes.length === 0) return;

  const resp = await showConfirmDialog({
    title: 'Confirmar Pendentes',
    text: `Deseja marcar todos os ${pendentesDoMes.length} lançamentos pendentes de ${activeMonth} como registados?`,
    confirmText: 'Sim, Confirmar Todos'
  });

  if (resp !== 'confirm') return;

  try {
    const batch = db.batch();
    pendentesDoMes.forEach(t => {
      const ref = db.collection('transacoes').doc(t.id);
      batch.update(ref, {
        confirmado: true,
        userId: currentUser.id,
        userEmail: currentUser.email,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    });
    await executarOperacaoFirestore(batch.commit());
    // Confirmar em lote pode estourar uma meta: o próximo renderAll avisa.
    avisarEstouroMeta = true;
    showToast(`${pendentesDoMes.length} lançamentos confirmados!`);
  } catch (err) {
    console.error(err);
    showToast("Erro ao confirmar em lote.", "error");
  }
}

async function deleteTransaction(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;

  if (tx.parcelaGroupId && tx.parcelaGroupId.trim() !== '') {
    const resp = await showConfirmDialog({
      title: 'Lançamento Recorrente / Parcelado',
      text: 'Este item faz parte de uma série mensal. O que deseja fazer?',
      confirmText: 'Apagar TODAS as parcelas/meses',
      extraButton: tx.confirmado ? 'Voltar este mês para Pendente' : 'Apagar APENAS este mês',
      isDanger: true
    });

    if (resp === 'confirm') {
      try {
        const batch = db.batch();
        const parcelasDoGrupo = transactions.filter(t => t.parcelaGroupId === tx.parcelaGroupId);
        parcelasDoGrupo.forEach(p => batch.delete(db.collection('transacoes').doc(p.id)));
        await executarOperacaoFirestore(batch.commit());
        showToast("Série completa removida!");
      } catch (err) {
        showToast("Erro ao remover série.", "error");
      }
    } else if (resp === 'extra') {
      if (tx.confirmado) {
        try {
          await executarOperacaoFirestore(
            db.collection('transacoes').doc(id).update({
              confirmado: false,
              userId: '',
              userEmail: '',
              updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            })
          );
          showToast("Lançamento voltou para pendente!", "info");
        } catch (err) {
          showToast("Erro ao voltar para pendente.", "error");
        }
      } else {
        try {
          await executarOperacaoFirestore(db.collection('transacoes').doc(id).delete());
          showToast("Lançamento deste mês removido!");
        } catch (err) {
          showToast("Erro ao remover.", "error");
        }
      }
    }
    return;
  }

  const resp = await showConfirmDialog({
    title: 'Gerenciar Lançamento',
    text: `O que deseja fazer com "${tx.desc}"?`,
    confirmText: 'Sim, Excluir',
    extraButton: tx.confirmado ? 'Voltar para Pendente' : null,
    isDanger: true
  });

  if (resp === 'confirm') {
    try {
      await executarOperacaoFirestore(db.collection('transacoes').doc(id).delete());
      showToast("Lançamento removido!");
    } catch (err) {
      showToast("Erro ao apagar transação.", "error");
    }
  } else if (resp === 'extra') {
    try {
      await executarOperacaoFirestore(
        db.collection('transacoes').doc(id).update({
          confirmado: false,
          userId: '',
          userEmail: '',
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        })
      );
      showToast("Lançamento voltou para pendente!", "info");
    } catch (err) {
      showToast("Erro ao voltar para pendente.", "error");
    }
  }
}

function selecionarTipoTx(tipo) {
  const radio = document.querySelector(`input[name="txType"][value="${tipo}"]`);
  if (radio) {
    radio.checked = true;
    toggleTxTypeUI();
  }
}

function toggleTxTypeUI() {
  const radioEntrada = document.querySelector('input[name="txType"][value="INCOME"]');
  const labelEntrada = document.getElementById('labelTabEntrada');
  const labelSaida = document.getElementById('labelTabSaida');
  const selectCat = document.getElementById('txCat');
  const containerSubCat = document.getElementById('containerSubCat');
  const containerDestino = document.getElementById('containerDestinoMeta');
  const containerRec = document.getElementById('containerRecorrencia');
  const selectPayment = document.getElementById('txPaymentMethod');

  if (!selectCat || !selectPayment) return;

  if (radioEntrada && radioEntrada.checked) {
    if (labelEntrada) labelEntrada.className = "w-1/2 text-center py-2.5 text-xs font-extrabold rounded-[1rem] cursor-pointer bg-white dark:bg-slate-900 text-brand-green shadow-sm transition";
    if (labelSaida) labelSaida.className = "w-1/2 text-center py-2.5 text-xs font-extrabold rounded-[1rem] cursor-pointer text-slate-500 dark:text-slate-400 transition";
    
    if (containerSubCat) containerSubCat.classList.add('hidden');
    if (containerDestino) containerDestino.classList.remove('hidden');
    if (containerRec) containerRec.classList.add('hidden');

    selectPayment.innerHTML = `
      <option value="PIX">⚡ PIX</option>
      <option value="Transferência">🏦 Transferência</option>
      <option value="Outros">🔄 Outros</option>
    `;

    selectCat.innerHTML = `
      <option value="Salário">💰 Salário</option>
      <option value="Renda Extra">💵 Renda Extra</option>
    `;
  } else {
    if (labelSaida) labelSaida.className = "w-1/2 text-center py-2.5 text-xs font-extrabold rounded-[1rem] cursor-pointer bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm transition";
    if (labelEntrada) labelEntrada.className = "w-1/2 text-center py-2.5 text-xs font-extrabold rounded-[1rem] cursor-pointer text-slate-500 dark:text-slate-400 transition";
    
    if (containerSubCat) containerSubCat.classList.remove('hidden');
    if (containerDestino) containerDestino.classList.add('hidden');
    if (containerRec && !editingTxId) containerRec.classList.remove('hidden');

    let opcoesPagamento = `<option value="PIX">⚡ PIX</option>`;
    opcoesPagamento += `<option value="Ticket Alimentação">🎫 Ticket Alimentação</option>`;
    
    const cartoes = currentWorkspace.cartoes || [];
    if (cartoes.length > 0) {
      cartoes.forEach(c => {
        opcoesPagamento += `<option value="Cartão: ${c.nome}">💳 ${c.nome}</option>`;
      });
    } else {
      opcoesPagamento += `<option value="Cartão de Crédito">💳 Cartão de Crédito</option>`;
    }
    opcoesPagamento += `<option value="Outros">🔄 Outros</option>`;
    selectPayment.innerHTML = opcoesPagamento;

    selectCat.innerHTML = `
      <option value="Gastos Fixos">🏠 Gastos Fixos</option>
      <option value="Gastos Gerais">🛒 Gastos Gerais</option>
      <option value="Lazer">🎉 Lazer</option>
      <option value="Investimentos">📈 Investimentos</option>
    `;
  }
  toggleParcelasUI();
}

// Importação inteligente: ignora assinaturas/parcelas e evita duplicatas por nome
async function importarGastosFixosMesAnterior() {
  const [nomeMesAtual, anoAtualStr] = activeMonth.split(' ');
  const indexMesAtual = mesesNomes.indexOf(nomeMesAtual);
  
  let indexMesAnterior = indexMesAtual - 1;
  let anoAnterior = parseInt(anoAtualStr, 10);
  
  if (indexMesAnterior < 0) {
    indexMesAnterior = 11;
    anoAnterior -= 1;
  }
  const mesAnteriorStr = `${mesesNomes[indexMesAnterior]} ${anoAnterior}`;

  const gastosFixosAnteriores = transactions.filter(t => 
    t.month === mesAnteriorStr && 
    t.cat === 'Gastos Fixos' && 
    (!t.parcelaGroupId || t.parcelaGroupId.trim() === '')
  );

  if (gastosFixosAnteriores.length === 0) {
    showToast(`Nenhum gasto fixo avulso encontrado em ${mesAnteriorStr}.`, "info");
    return;
  }

  const descricoesNoAtual = transactions
    .filter(t => t.month === activeMonth)
    .map(t => (t.desc || '').trim().toLowerCase());

  const paraImportar = gastosFixosAnteriores.filter(t => 
    !descricoesNoAtual.includes((t.desc || '').trim().toLowerCase())
  );

  if (paraImportar.length === 0) {
    showToast(`Todos os gastos fixos de ${mesAnteriorStr} já constam em ${activeMonth}!`, "info");
    return;
  }

  const resp = await showConfirmDialog({
    title: 'Importar Gastos Fixos',
    text: `Encontramos ${paraImportar.length} gasto(s) fixo(s) de ${mesAnteriorStr} que ainda não estão em ${activeMonth}. Deseja importar?`,
    confirmText: 'Importar'
  });
  if (resp !== 'confirm') return;

  try {
    const batch = db.batch();

    paraImportar.forEach(txAntiga => {
      const novoDocRef = db.collection('transacoes').doc();
      
      let novaDataStr = txAntiga.date;
      if (novaDataStr && novaDataStr.length === 10) {
        const partesDia = novaDataStr.split('-');
        const diaOriginal = partesDia[2];
        const novoMesNum = String(indexMesAtual + 1).padStart(2, '0');
        novaDataStr = `${anoAtualStr}-${novoMesNum}-${diaOriginal}`;
      } else {
        novaDataStr = new Date().toISOString().split('T')[0];
      }

      batch.set(novoDocRef, {
        desc: txAntiga.desc,
        amount: txAntiga.amount,
        type: txAntiga.type || 'EXPENSE',
        cat: 'Gastos Fixos',
        subCat: txAntiga.subCat || 'Outros',
        paymentMethod: txAntiga.paymentMethod || 'PIX',
        month: activeMonth,
        date: novaDataStr,
        confirmado: false,
        userId: '',
        userEmail: '',
        workspaceId: currentWorkspace.id,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    });

    await executarOperacaoFirestore(batch.commit());
    showToast(`${paraImportar.length} gasto(s) fixo(s) importado(s) com sucesso!`);
    
  } catch (err) {
    console.error("Erro ao importar gastos fixos:", err);
    showToast("Erro ao importar gastos fixos.", "error");
  }
}

