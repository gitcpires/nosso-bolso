// Carteira livre: saldo e gastos separados por mês.
// ==========================================
// FUNÇÕES DA CARTEIRA LIVRE (POR MÊS)
// ==========================================

function openCarteiraLivreModal() {
  document.getElementById('carteiraLivreModal').classList.remove('hidden');
  renderCarteiraLivre();
}

function closeCarteiraLivreModal() {
  document.getElementById('carteiraLivreModal').classList.add('hidden');
  document.getElementById('containerEditSaldoLivre').classList.add('hidden');
}

function toggleEditSaldoLivre() {
  const container = document.getElementById('containerEditSaldoLivre');
  container.classList.toggle('hidden');
  if (!container.classList.contains('hidden')) {
    document.getElementById('inputNovoSaldoLivre').value = carteiraLivreSaldos[activeMonth] || 0;
  }
}

async function salvarSaldoLivre() {
  const novoValor = parseFloat(document.getElementById('inputNovoSaldoLivre').value) || 0;
  try {
    carteiraLivreSaldos[activeMonth] = novoValor;
    
    await executarOperacaoFirestore(
      db.collection('users').doc(currentUser.id).set({
        carteiraLivreSaldos: carteiraLivreSaldos
      }, { merge: true })
    );
    
    toggleEditSaldoLivre();
    renderCarteiraLivre();
    showToast("Saldo base atualizado!");
  } catch(err) {
    showToast("Erro ao salvar saldo livre.", "error");
  }
}

function ouvinteCarteiraLivre() {
  if (!currentUser.id) return;
  
  db.collection('carteira_livre')
    .where('userId', '==', currentUser.id)
    .onSnapshot({ includeMetadataChanges: true }, (snapshot) => {
      gastosLivresGlobais = [];
      snapshot.forEach(doc => {
        const data = doc.data({ serverTimestamps: 'estimate' });
        gastosLivresGlobais.push({
          id: doc.id,
          ...data,
          isOffline: doc.metadata.hasPendingWrites
        });
      });
      gastosLivresGlobais.sort((a, b) => {
        const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return timeB - timeA;
      });
      renderCarteiraLivre();
    });
}

async function adicionarGastoLivre(e) {
  e.preventDefault();
  const desc = document.getElementById('descGastoLivre').value.trim();
  const amount = parseFloat(document.getElementById('valorGastoLivre').value);
  
  if(!desc || isNaN(amount)) return;

  try {
    await executarOperacaoFirestore(
      db.collection('carteira_livre').add({
        userId: currentUser.id,
        desc: desc,
        amount: amount,
        date: new Date().toISOString().split('T')[0],
        month: activeMonth, 
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      })
    );
    document.getElementById('descGastoLivre').value = '';
    document.getElementById('valorGastoLivre').value = '';
    showToast("Gasto descontado da carteira livre!");
  } catch (err) {
    showToast("Erro ao registrar gasto.", "error");
  }
}

async function deletarGastoLivre(id) {
  const resp = await showConfirmDialog({
    title: 'Excluir Gasto Privado',
    text: 'Deseja remover este item do seu histórico privado?',
    confirmText: 'Excluir',
    isDanger: true
  });

  if (resp === 'confirm') {
    try {
      await executarOperacaoFirestore(db.collection('carteira_livre').doc(id).delete());
      showToast("Item removido.");
    } catch(err) {
      showToast("Erro ao excluir.", "error");
    }
  }
}

function renderCarteiraLivre() {
  const modalMesEl = document.getElementById('modalCarteiraMes');
  if(modalMesEl) modalMesEl.innerText = activeMonth;

  const saldoBaseMes = carteiraLivreSaldos[activeMonth] || 0;
  const gastosDoMes = gastosLivresGlobais.filter(g => g.month === activeMonth);
  
  const totalGastoNoMes = gastosDoMes.reduce((acc, curr) => acc + curr.amount, 0);
  const saldoAtual = saldoBaseMes - totalGastoNoMes;
  
  const displayEl = document.getElementById('displaySaldoLivre');
  if(displayEl) {
    if (showBigBalance) {
      displayEl.innerText = `R$ ${saldoAtual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
      displayEl.className = saldoAtual < 0 
        ? "text-2xl font-black text-rose-600 dark:text-rose-400" 
        : "text-2xl font-black text-emerald-700 dark:text-emerald-400";
    } else {
      displayEl.innerText = "•••••";
      displayEl.className = "text-2xl font-black text-emerald-700 dark:text-emerald-400";
    }
  }

  const lista = document.getElementById('listaGastosLivres');
  if(!lista) return;

  lista.innerHTML = '';
  
  if(gastosDoMes.length === 0) {
    lista.innerHTML = '<p class="text-xs font-bold text-slate-400 text-center py-5 bg-white dark:bg-slate-800 rounded-2xl shadow-sm">Nenhum gasto livre registrado neste mês.</p>';
    return;
  }

  gastosDoMes.forEach(g => {
    const dataFormatada = g.date ? g.date.split('-').reverse().join('/') : '';
    const valorGastoExibicao = showBigBalance ? `- R$ ${g.amount.toFixed(2).replace('.', ',')}` : '- •••••';
    const offlineTag = g.isOffline
      ? `<span class="ml-1.5 text-[9px] bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-extrabold"><i class="fa-solid fa-cloud-arrow-up text-[8px] mr-0.5"></i>Offline</span>`
      : '';
    
    lista.innerHTML += `
      <div class="flex items-center justify-between bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm dark:border dark:border-slate-700">
        <div class="truncate pr-2 w-full">
          <span class="text-sm font-extrabold text-slate-800 dark:text-slate-200 block truncate">${g.desc}</span>
          <span class="text-[10px] font-bold text-slate-500 mt-1 block"><i class="fa-regular fa-calendar mr-1"></i>${dataFormatada}${offlineTag}</span>
        </div>
        <div class="flex items-center gap-3 shrink-0 pl-2">
          <span class="text-sm font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">${valorGastoExibicao}</span>
          <button onclick="deletarGastoLivre('${g.id}')" class="text-slate-400 hover:text-rose-500 transition p-1"><i class="fa-solid fa-trash-can text-sm"></i></button>
        </div>
      </div>
    `;
  });
}

