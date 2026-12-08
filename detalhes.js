// Detalhes da categoria e anotações dentro de cada gasto.
// ==========================================
// DETALHES DE CATEGORIAS (METAS - PRIVACIDADE 100% APLICADA)
// ==========================================

function abrirDetalhesCategoria(nomeCategoria, metaValor) {
  const currentTxConfirmadas = transactions.filter(t => t.month === activeMonth && t.confirmado === true && t.cat === nomeCategoria);
  
  const totalGasto = currentTxConfirmadas.reduce((s, t) => s + t.amount, 0);
  // Mesmo arredondamento em centavos: gasto igual à meta não é "Passou".
  const diferenca = Math.round((metaValor - totalGasto) * 100) / 100;

  document.getElementById('detalheCatTitulo').innerText = nomeCategoria;
  
  let iconeClass = "fa-list";
  let bgIcon = "bg-blue-100 text-blue-600";
  if (nomeCategoria === 'Gastos Fixos') { iconeClass = "fa-bullseye"; bgIcon = "bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400"; }
  if (nomeCategoria === 'Gastos Gerais') { iconeClass = "fa-star"; bgIcon = "bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400"; }
  if (nomeCategoria === 'Lazer') { iconeClass = "fa-cart-shopping"; bgIcon = "bg-purple-100 text-purple-600 dark:bg-purple-900/50 dark:text-purple-400"; }
  if (nomeCategoria === 'Investimentos') { iconeClass = "fa-chart-column"; bgIcon = "bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400"; }
  
  const iconeEl = document.getElementById('detalheCatIcone');
  iconeEl.className = `w-10 h-10 rounded-full flex items-center justify-center text-lg ${bgIcon}`;
  iconeEl.innerHTML = `<i class="fa-solid ${iconeClass}"></i>`;

  const totalGastoEl = document.getElementById('detalheCatTotalGasto');
  const metaValorEl = document.getElementById('detalheCatMetaValor');

  if (totalGastoEl) {
    totalGastoEl.innerText = showBigBalance 
      ? `R$ ${totalGasto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` 
      : '•••••';
  }
  if (metaValorEl) {
    metaValorEl.innerText = showBigBalance 
      ? `R$ ${metaValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` 
      : '•••••';
  }

  const statusEl = document.getElementById('detalheCatStatus');
  if (statusEl) {
    if (diferenca >= 0) {
      statusEl.innerText = showBigBalance ? `Sobra: R$ ${diferenca.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'Sobra: •••••';
      statusEl.className = "text-[11px] font-extrabold px-2 py-1 rounded-md bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400";
    } else {
      statusEl.innerText = showBigBalance ? `Passou: R$ ${Math.abs(diferenca).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : 'Passou: •••••';
      statusEl.className = "text-[11px] font-extrabold px-2 py-1 rounded-md bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-400";
    }
  }

  const listaEl = document.getElementById('detalheCatLista');
  listaEl.innerHTML = '';

  if (currentTxConfirmadas.length === 0) {
    listaEl.innerHTML = '<p class="text-xs font-bold text-slate-400 text-center py-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">Nenhum lançamento registado.</p>';
  } else {
    currentTxConfirmadas.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(t => {
      const dataFormatada = t.date ? t.date.split('-').reverse().join('/') : '';
      const subCatBadge = t.subCat ? `<span class="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded font-bold">${t.subCat}</span>` : '';
      const valorItem = showBigBalance ? `R$ ${t.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
      
      listaEl.innerHTML += `
        <div class="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-50 dark:border-slate-700">
          <div class="pr-2 truncate w-full">
            <span class="text-xs font-extrabold text-slate-800 dark:text-slate-200 block truncate">${t.desc}</span>
            <div class="flex items-center gap-2 mt-1">
              <span class="text-[10px] font-bold text-slate-500"><i class="fa-regular fa-calendar mr-1"></i> ${dataFormatada}</span>
              ${subCatBadge}
            </div>
          </div>
          <span class="text-sm font-black text-rose-600 dark:text-rose-400 shrink-0">${valorItem}</span>
        </div>
      `;
    });
  }

  document.getElementById('detalhesCategoriaModal').classList.remove('hidden');
}

function fecharDetalhesCategoria() {
  document.getElementById('detalhesCategoriaModal').classList.add('hidden');
}

// ==========================================
// CONTROLE INTERNO: GASTOS FIXOS > ALIMENTAÇÃO
// ==========================================

function openControleAlimentacaoModal(txId) {
  currentControleTxId = txId;
  document.getElementById('controleAlimentacaoModal').classList.remove('hidden');
  renderControleAlimentacao();
}

function closeControleAlimentacaoModal() {
  document.getElementById('controleAlimentacaoModal').classList.add('hidden');
  currentControleTxId = null;
}

function renderControleAlimentacao() {
  if (!currentControleTxId) return;
  const tx = transactions.find(t => t.id === currentControleTxId);
  if (!tx) {
    closeControleAlimentacaoModal();
    return;
  }

  const tituloEl = document.getElementById('tituloControleAlim');
  if (tituloEl) tituloEl.innerText = tx.desc || 'Alimentação';

  const subGastos = Array.isArray(tx.subGastos) ? tx.subGastos : [];
  const totalGasto = subGastos.reduce((acc, g) => acc + (Number(g.amount) || 0), 0);
  const saldoRestante = Number(tx.amount) - totalGasto;

  const baseEl = document.getElementById('displayBaseAlim');
  if (baseEl) {
    baseEl.innerText = showBigBalance
      ? `R$ ${Number(tx.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
      : '•••••';
  }

  const saldoEl = document.getElementById('displaySaldoAlim');
  if (saldoEl) {
    if (showBigBalance) {
      saldoEl.innerText = `R$ ${saldoRestante.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
      saldoEl.className = saldoRestante < 0
        ? "text-2xl font-black text-rose-600 dark:text-rose-400"
        : "text-2xl font-black text-emerald-700 dark:text-emerald-400";
    } else {
      saldoEl.innerText = '•••••';
      saldoEl.className = "text-2xl font-black text-emerald-700 dark:text-emerald-400";
    }
  }

  const listaEl = document.getElementById('listaGastosAlim');
  if (!listaEl) return;

  if (subGastos.length === 0) {
    listaEl.innerHTML = '<p class="text-xs font-bold text-slate-400 text-center py-5 bg-white dark:bg-slate-800 rounded-2xl shadow-sm">Nenhum gasto descontado ainda.</p>';
    return;
  }

  listaEl.innerHTML = '';
  [...subGastos].reverse().forEach(g => {
    const dataFormatada = g.date ? g.date.split('-').reverse().join('/') : '';
    const valorExibicao = showBigBalance ? `- R$ ${Number(g.amount).toFixed(2).replace('.', ',')}` : '- •••••';

    listaEl.innerHTML += `
      <div class="flex items-center justify-between bg-white dark:bg-slate-800 p-3.5 rounded-2xl shadow-sm dark:border dark:border-slate-700">
        <div class="truncate pr-2 w-full">
          <span class="text-sm font-extrabold text-slate-800 dark:text-slate-200 block truncate">${g.desc}</span>
          <span class="text-[10px] font-bold text-slate-500 mt-0.5 block"><i class="fa-regular fa-calendar mr-1"></i>${dataFormatada}</span>
        </div>
        <div class="flex items-center gap-3 shrink-0 pl-2">
          <span class="text-sm font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">${valorExibicao}</span>
          <button onclick="deletarSubGastoAlimentacao('${g.id}')" class="text-slate-400 hover:text-rose-500 transition p-1"><i class="fa-solid fa-trash-can text-sm"></i></button>
        </div>
      </div>
    `;
  });
}

async function adicionarSubGastoAlimentacao(e) {
  e.preventDefault();
  if (!currentControleTxId) return;

  const tx = transactions.find(t => t.id === currentControleTxId);
  if (!tx) return;

  const desc = document.getElementById('descGastoAlim').value.trim();
  const amount = parseFloat(document.getElementById('valorGastoAlim').value);
  if (!desc || isNaN(amount) || amount <= 0) return;

  const subGastosAtuais = Array.isArray(tx.subGastos) ? [...tx.subGastos] : [];
  subGastosAtuais.push({
    id: 'sub_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    desc,
    amount,
    date: new Date().toISOString().split('T')[0]
  });

  try {
    await executarOperacaoFirestore(
      db.collection('transacoes').doc(currentControleTxId).update({
        subGastos: subGastosAtuais,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      })
    );
    document.getElementById('descGastoAlim').value = '';
    document.getElementById('valorGastoAlim').value = '';
    renderControleAlimentacao();
    showToast("Anotação registrada!");
  } catch (err) {
    console.error(err);
    showToast("Erro ao registrar gasto.", "error");
  }
}

async function deletarSubGastoAlimentacao(subId) {
  if (!currentControleTxId) return;
  const tx = transactions.find(t => t.id === currentControleTxId);
  if (!tx) return;

  const resp = await showConfirmDialog({
    title: 'Excluir anotação',
    text: 'Deseja remover esta anotação?',
    confirmText: 'Excluir',
    isDanger: true
  });

  if (resp !== 'confirm') return;

  const novosSubGastos = (tx.subGastos || []).filter(g => g.id !== subId);

  try {
    await executarOperacaoFirestore(
      db.collection('transacoes').doc(currentControleTxId).update({
        subGastos: novosSubGastos,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      })
    );
    renderControleAlimentacao();
    showToast("Gasto removido.");
  } catch (err) {
    console.error(err);
    showToast("Erro ao remover gasto.", "error");
  }
}

