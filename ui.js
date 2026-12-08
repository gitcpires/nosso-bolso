// Avisos (toasts), janelas de confirmação, dicas do dia e perfil/configurações.
// ==========================================
// SISTEMA DE NOTIFICAÇÕES MODERNAS (TOASTS & MODAIS)
// ==========================================

function showToast(msg, tipo = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  const cores = {
    success: 'bg-emerald-600 text-white border-emerald-500',
    error: 'bg-rose-600 text-white border-rose-500',
    info: 'bg-slate-800 text-white border-slate-700'
  };
  const icones = {
    success: 'fa-circle-check',
    error: 'fa-circle-exclamation',
    info: 'fa-circle-info'
  };

  toast.className = `toast-enter flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs font-extrabold pointer-events-auto max-w-sm ${cores[tipo] || cores.info}`;
  toast.innerHTML = `<i class="fa-solid ${icones[tipo] || icones.info} text-sm shrink-0"></i><span class="leading-tight">${msg}</span>`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-15px) scale(0.95)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, 3000);
}

function showConfirmDialog({ title, text, confirmText = 'Confirmar', cancelText = 'Cancelar', isDanger = false, extraButton = null }) {
  return new Promise((resolve) => {
    const modal = document.getElementById('customConfirmModal');
    const titleEl = document.getElementById('confirmModalTitle');
    const textEl = document.getElementById('confirmModalText');
    const iconEl = document.getElementById('confirmModalIcon');
    const btnsEl = document.getElementById('confirmModalButtons');

    titleEl.innerText = title;
    textEl.innerText = text;
    iconEl.className = isDanger 
      ? 'w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto text-xl'
      : 'w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-xl';
    iconEl.innerHTML = isDanger ? '<i class="fa-solid fa-triangle-exclamation"></i>' : '<i class="fa-solid fa-circle-question"></i>';

    btnsEl.innerHTML = '';

    const btnConfirm = document.createElement('button');
    btnConfirm.className = `w-full py-3 rounded-xl text-xs font-extrabold text-white transition ${isDanger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-green hover:bg-emerald-600'}`;
    btnConfirm.innerText = confirmText;
    btnConfirm.onclick = () => { modal.classList.add('hidden'); resolve('confirm'); };
    btnsEl.appendChild(btnConfirm);

    if (extraButton) {
      const btnExtra = document.createElement('button');
      btnExtra.className = 'w-full py-3 rounded-xl text-xs font-extrabold bg-amber-100 text-amber-800 hover:bg-amber-200 transition';
      btnExtra.innerText = extraButton;
      btnExtra.onclick = () => { modal.classList.add('hidden'); resolve('extra'); };
      btnsEl.appendChild(btnExtra);
    }

    const btnCancel = document.createElement('button');
    btnCancel.className = 'w-full py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition';
    btnCancel.innerText = cancelText;
    btnCancel.onclick = () => { modal.classList.add('hidden'); resolve('cancel'); };
    btnsEl.appendChild(btnCancel);

    modal.classList.remove('hidden');
  });
}

// ==========================================
// BANCO DE DICAS E MENSAGENS DIÁRIAS (60 FRASES)
// ==========================================

const mensagensDiarias = [
  { titulo: "Dia de planejar!", subtitulo: "O primeiro passo para o sucesso é o planejamento." },
  { titulo: "Pequenos passos", subtitulo: "Cada economia conta para sua meta maior." },
  { titulo: "Foco no futuro", subtitulo: "Invista hoje para colher amanhã." },
  { titulo: "Você no controle!", subtitulo: "Organização é a chave para a liberdade." },
  { titulo: "Dia de revisar", subtitulo: "Veja se seus gastos estão alinhados com suas metas." },
  { titulo: "Mente milionária", subtitulo: "O segredo é gastar menos do que se ganha." },
  { titulo: "Semana produtiva", subtitulo: "Mantenha o foco e evite compras por impulso." },
  { titulo: "Disciplina é ouro", subtitulo: "Suas escolhas financeiras definem seu futuro." },
  { titulo: "Progresso constante", subtitulo: "Um passo por vez em direção aos seus sonhos." },
  { titulo: "Celebre vitórias", subtitulo: "Atingiu uma meta hoje? Comemore!" },
  { titulo: "Visão além de hoje", subtitulo: "A prosperidade é construída a longo prazo." },
  { titulo: "Controle os impulsos", subtitulo: "A gratificação adiada é um superpoder." },
  { titulo: "Conhecimento é poder", subtitulo: "Quanto mais entende seu dinheiro, mais ele cresce." },
  { titulo: "Equilíbrio financeiro", subtitulo: "Aproveite o hoje sem esquecer de poupar." },
  { titulo: "Orçamento em dia", subtitulo: "Anotar tudo é o que te mantém focado." },
  { titulo: "Aja com sabedoria", subtitulo: "Seu dinheiro é a ferramenta para construir sua vida." },
  { titulo: "Menos é mais", subtitulo: "Reduza o excesso e foque no que importa." },
  { titulo: "Resiliência sempre", subtitulo: "Imprevistos acontecem, reforce a reserva." },
  { titulo: "Você é capaz!", subtitulo: "Qualquer objetivo financeiro é alcançável com tempo." },
  { titulo: "Hábitos enriquecem", subtitulo: "A repetição diária constrói fortunas." },
  { titulo: "Atenção aos detalhes", subtitulo: "Pequenos vazamentos afundam grandes navios." },
  { titulo: "Pense em investir", subtitulo: "Faça seu dinheiro trabalhar por você hoje." },
  { titulo: "Força na reta final", subtitulo: "Mantenha a firmeza para fechar no azul." },
  { titulo: "Educação financeira", subtitulo: "Sempre há algo novo para aprender hoje." },
  { titulo: "Rumo à liberdade", subtitulo: "Cada centavo economizado é um passo a mais." },
  { titulo: "Agradeça sempre", subtitulo: "A gratidão atrai mais prosperidade." },
  { titulo: "Mantenha a rota", subtitulo: "A consistência é o que traz o resultado real." },
  { titulo: "Avalie seus gastos", subtitulo: "O que deu certo? O que pode melhorar?" },
  { titulo: "Mais um passo!", subtitulo: "Parabéns por cuidar bem do seu dinheiro!" },
  { titulo: "Pague-se primeiro", subtitulo: "Guarde uma parte do seu ganho antes de gastar." },
  { titulo: "Regra do 50-30-20", subtitulo: "Uma ótima forma de dividir seu orçamento." },
  { titulo: "Cuidado com o crédito", subtitulo: "Cartão é ferramenta, não extensão do salário." },
  { titulo: "Invista em si mesmo", subtitulo: "O melhor rendimento vem do seu conhecimento." },
  { titulo: "O tempo a seu favor", subtitulo: "Os juros compostos são a oitava maravilha do mundo." },
  { titulo: "Revise assinaturas", subtitulo: "Você realmente usa tudo que paga mensalmente?" },
  { titulo: "Evite dívidas ruins", subtitulo: "Só financie se for para multiplicar capital." },
  { titulo: "Metas claras", subtitulo: "Quem não sabe para onde vai, não chega a lugar nenhum." },
  { titulo: "Dinheiro é energia", subtitulo: "Canalize-o para o que realmente te faz feliz." },
  { titulo: "Diversifique", subtitulo: "Não coloque todos os ovos na mesma cesta." },
  { titulo: "Viva abaixo do limite", subtitulo: "Gaste sempre menos do que você pode pagar." },
  { titulo: "Automatize poupanças", subtitulo: "Facilite o ato de guardar dinheiro." },
  { titulo: "Descontos contam", subtitulo: "Negociar é uma habilidade que gera riqueza." },
  { titulo: "Valorize seu suor", subtitulo: "Pense em quantas horas de trabalho algo custa." },
  { titulo: "Mude a mentalidade", subtitulo: "Pense como investidor, não só como consumidor." },
  { titulo: "Dinheiro não aceita desaforo", subtitulo: "Seja intencional com cada real gasto." },
  { titulo: "Crie novas rendas", subtitulo: "Não dependa de apenas uma fonte de dinheiro." },
  { titulo: "A paciência paga", subtitulo: "Grandes fortunas não nascem da noite para o dia." },
  { titulo: "Seja realista", subtitulo: "Metas impossíveis só geram frustração." },
  { titulo: "Faça listas de compra", subtitulo: "Ir ao mercado com fome e sem lista é perigoso." },
  { titulo: "Você está no caminho", subtitulo: "Apenas continue fazendo o básico bem feito." },
  { titulo: "O poder do não", subtitulo: "Dizer não hoje é dizer sim para o seu futuro." },
  { titulo: "Reveja prioridades", subtitulo: "Onde você gasta mostra o que você valoriza." },
  { titulo: "Elimine os juros", subtitulo: "Quite as dívidas mais caras o quanto antes." },
  { titulo: "Simplifique", subtitulo: "Uma vida financeira simples é uma vida em paz." },
  { titulo: "Foque na solução", subtitulo: "Reclamar não aumenta saldo bancário." },
  { titulo: "Você contra você", subtitulo: "Não compare seus bastidores com o palco dos outros." },
  { titulo: "Cuide da saúde", subtitulo: "Saúde física é o seu maior ativo financeiro." },
  { titulo: "Seja grato", subtitulo: "A abundância começa na mente." },
  { titulo: "Construa o seu império", subtitulo: "Tijolo por tijolo, dia após dia." },
  { titulo: "Amanhã é um novo dia", subtitulo: "Errou no orçamento? Recomece amanhã!" }
];

let currentDicaIndex = 0;
let categoryPieChartInstance = null;
let evolutionBarChartInstance = null;
let subCategoryBarChartInstance = null;
let modoMetasAtual = 'perc';

// Aviso de meta estourada: guarda as categorias que já estavam
// estouradas para só avisar (toast) quando uma meta ESTOURA de
// novo — e só logo depois de guardar ou confirmar um lançamento.
// Abrir o app com a meta já estourada mostra a faixa vermelha
// no painel, sem toast.
let metasEstouradasAntes = new Set();
let avisarEstouroMeta = false;
let editingTxId = null;

let carteiraLivreSaldos = {}; 
let gastosLivresGlobais = []; 
let currentControleTxId = null;

auth.onAuthStateChanged(async (userAuth) => {
  if (!userAuth) {
    localStorage.removeItem('nossoBolsoSession');
    window.location.href = 'index.html';
    return;
  }

  const uid = userAuth.uid;
  const email = userAuth.email;
  currentUser.id = uid;
  currentUser.email = email;
  currentUser.name = email.split('@')[0];

  await persistenceReady;

  // 1. Se já estava logado, abre imediatamente usando a sessão salva (ideal para offline)
  const sessaoSalva = JSON.parse(localStorage.getItem('nossoBolsoSession') || 'null');
  let sessaoIniciada = false;

  if (sessaoSalva && sessaoSalva.uid === uid && sessaoSalva.status === 'approved' && sessaoSalva.workspaceId) {
    currentWorkspace.id = sessaoSalva.workspaceId;
    currentWorkspace.code = sessaoSalva.workspaceCode || '----';
    carteiraLivreSaldos = sessaoSalva.carteiraLivreSaldos || {};

    document.getElementById('loadingScreen').classList.add('hidden');
    initUserSession();
    iniciarMensagemMotivacionalDiaria();
    sessaoIniciada = true;
  }

  // 2. Busca dados atualizados (do cache se offline, ou do servidor se online)
  try {
    const userDocRef = db.collection('users').doc(uid);
    let userDoc;

    if (!navigator.onLine) {
      userDoc = await userDocRef.get({ source: 'cache' }).catch(() => null);
    } else {
      userDoc = await userDocRef.get();
    }

    if (!userDoc || !userDoc.exists) {
      if (!navigator.onLine && sessaoIniciada) return;

      await executarOperacaoFirestore(userDocRef.set({
        email: email,
        status: 'pending',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }));
      userDoc = await userDocRef.get();
    }

    const userData = userDoc.data();
    carteiraLivreSaldos = userData.carteiraLivreSaldos || {};

    localStorage.setItem('nossoBolsoSession', JSON.stringify({
      uid,
      status: userData.status,
      workspaceId: userData.workspaceId || '',
      workspaceCode: userData.workspaceCode || '----',
      carteiraLivreSaldos: carteiraLivreSaldos
    }));

    if (userData.status !== 'approved') {
      document.getElementById('loadingScreen').classList.add('hidden');
      document.getElementById('pendingScreen').classList.remove('hidden');
      return;
    }

    if (!userData.workspaceId) {
      document.getElementById('loadingScreen').classList.add('hidden');
      document.getElementById('setupWorkspaceModal').classList.remove('hidden');
      // Se já enviou um pedido de entrada, volta a acompanhá-lo.
      verificarPedidoPendenteAoEntrar();
      return;
    }

    currentWorkspace.id = userData.workspaceId;
    currentWorkspace.code = userData.workspaceCode || '----';

    // Grupo antigo (código de 4 números): troca pelo convite
    // novo de 8 caracteres na primeira abertura com internet.
    if (navigator.onLine && codigoConviteAntigo(currentWorkspace.code)) {
      migrarCodigoConviteAntigo();
    }

    if (!sessaoIniciada) {
      document.getElementById('loadingScreen').classList.add('hidden');
      initUserSession();
      iniciarMensagemMotivacionalDiaria();
    } else {
      renderCarteiraLivre();
    }
  } catch (err) {
    console.error(err);
    if (!sessaoIniciada) {
      document.getElementById('loadingScreen').innerHTML = `<p class="text-xs text-rose-600 font-bold px-4 text-center">Erro ao carregar dados. Abra o app uma vez com internet para ativar o modo offline.</p>`;
    }
  }
});

function iniciarMensagemMotivacionalDiaria() {
  const agora = new Date();
  const diaDoAno = Math.floor((agora - new Date(agora.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
  currentDicaIndex = diaDoAno % mensagensDiarias.length;
  renderizarDica();
}

function renderizarDica() {
  const msg = mensagensDiarias[currentDicaIndex];
  const tituloEl = document.getElementById('bannerTitulo');
  const subEl = document.getElementById('bannerSubtitulo');
  
  if (tituloEl && subEl) {
    tituloEl.innerText = msg.titulo;
    subEl.innerText = msg.subtitulo;
  }
}

function proximaDica() {
  currentDicaIndex = (currentDicaIndex + 1) % mensagensDiarias.length;
  renderizarDica();
}

function toggleVisibility() {
  showBigBalance = !showBigBalance;
  const icon = document.getElementById('eyeIcon');
  
  if (icon) {
    if (showBigBalance) {
      icon.className = "fa-solid fa-eye text-sm text-white";
    } else {
      icon.className = "fa-solid fa-eye-slash text-sm text-white/60";
    }
  }
  
  renderAll(); 
}

