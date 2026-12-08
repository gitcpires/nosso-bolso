// Navegação: trocar de aba e deslizar o dedo para mudar de aba.
// ==========================================
// NAVEGAÇÃO E GESTOS DE DESLIZAR
// ==========================================

function switchTab(tab) {
  fecharFiltroAvancado();
  ['resumo', 'extrato', 'invest', 'graficos'].forEach(t => {
    const el = document.getElementById(`tab-${t}`);
    if (el) {
      el.classList.add('hidden');
      el.style = '';
    }
  });

  const activeEl = document.getElementById(`tab-${tab}`);
  if (activeEl) {
    activeEl.classList.remove('hidden');
    activeEl.style = '';
  }

  if (tab === 'extrato') {
    renderTransactionsList();
  }

  ['resumo', 'extrato', 'invest', 'graficos'].forEach(name => {
    const btn = document.getElementById(`bottomNav${name.charAt(0).toUpperCase() + name.slice(1)}`);
    const indicator = document.getElementById(`indicator${name.charAt(0).toUpperCase() + name.slice(1)}`);
    
    if (btn) {
      if (name === tab) {
        btn.className = 'relative flex flex-col items-center justify-center text-brand-green pb-2 transition active:scale-95';
        if (indicator) indicator.classList.remove('hidden');
      } else {
        btn.className = 'relative flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 pb-2 transition active:scale-95';
        if (indicator) indicator.classList.add('hidden');
      }
    }
  });

  renderAll();
}

const containerSwipe = document.getElementById('mainSwipeContainer');
let inicioX = 0;
let deslizando = false;
const ordemAbas = ['resumo', 'extrato', 'invest', 'graficos'];

if (containerSwipe) {
  containerSwipe.addEventListener('touchstart', (e) => {
    inicioX = e.touches[0].clientX;
    deslizando = true;
  }, { passive: true });

  containerSwipe.addEventListener('touchmove', (e) => {
    if (!deslizando) return;
    
    let movimentoX = e.touches[0].clientX - inicioX;
    let abaAtivaIndex = ordemAbas.findIndex(t => !document.getElementById(`tab-${t}`).classList.contains('hidden'));
    let elAbaAtual = document.getElementById(`tab-${ordemAbas[abaAtivaIndex]}`);
    
    if (elAbaAtual) {
      elAbaAtual.style.transform = `translateX(${movimentoX * 0.2}px)`;
      elAbaAtual.style.opacity = `${1 - Math.abs(movimentoX / window.innerWidth)}`;
    }
  }, { passive: true });

  containerSwipe.addEventListener('touchend', (e) => {
    if (!deslizando) return;
    deslizando = false;
    
    let fimX = e.changedTouches[0].clientX;
    let diferenca = fimX - inicioX;
    let abaAtivaIndex = ordemAbas.findIndex(t => !document.getElementById(`tab-${t}`).classList.contains('hidden'));
    let elAbaAtual = document.getElementById(`tab-${ordemAbas[abaAtivaIndex]}`);
    
    const limite = 50; 

    if (Math.abs(diferenca) > limite) {
       if (diferenca < 0 && abaAtivaIndex < ordemAbas.length - 1) {
         mudarAbaComFade(abaAtivaIndex + 1);
       } else if (diferenca > 0 && abaAtivaIndex > 0) {
         mudarAbaComFade(abaAtivaIndex - 1);
       } else {
         resetarAbaAtual(elAbaAtual);
       }
    } else {
       resetarAbaAtual(elAbaAtual);
    }
  });
}

function resetarAbaAtual(elAba) {
  if(elAba) {
    // Limpa o transform em vez de deixar translateX(0px): um
    // transform qualquer na aba faz os painéis fixos (ex.: o
    // filtro) se posicionarem em relação à aba e não à tela,
    // e o painel abria fora da vista.
    elAba.style.transform = '';
    elAba.style.opacity = '1';
  }
}

function mudarAbaComFade(novoIndex) {
  const abaAtivaIndex = ordemAbas.findIndex(t => !document.getElementById(`tab-${t}`).classList.contains('hidden'));
  const elAbaAtual = document.getElementById(`tab-${ordemAbas[abaAtivaIndex]}`);
  
  if(elAbaAtual) {
     elAbaAtual.style.opacity = '0';
     setTimeout(() => {
        elAbaAtual.style.transform = '';
        elAbaAtual.style.opacity = '1';
        switchTab(ordemAbas[novoIndex]);
     }, 150);
  } else {
     switchTab(ordemAbas[novoIndex]);
  }
}
