// Firebase: configuracao, auth e db vivem em firebase-config.js,
// carregado antes deste arquivo. Nao duplique a config aqui.
// ==========================================
// PERSISTÊNCIA OFFLINE E STATUS DE CONEXÃO
// ==========================================

const persistenceReady = db.enablePersistence({ synchronizeTabs: true }).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Persistência offline indisponível: múltiplas abas abertas.');
  } else if (err.code === 'unimplemented') {
    console.warn('Este navegador não suporta persistência offline.');
  }
});

// Evita travar modais/botões quando offline (o Firestore grava no cache local na hora e sincroniza depois)
function executarOperacaoFirestore(promise) {
  if (!navigator.onLine) {
    promise.catch((err) => console.error('Erro ao sincronizar operação offline:', err));
    return Promise.resolve();
  }
  return promise;
}

function atualizarStatusConexao() {
  const banner = document.getElementById('offlineBanner');
  if (!banner) return;
  if (navigator.onLine) {
    banner.classList.add('hidden');
  } else {
    banner.classList.remove('hidden');
  }
}

window.addEventListener('online', () => {
  atualizarStatusConexao();
  showToast('Conexão restabelecida! Sincronizando dados...', 'success');
});

window.addEventListener('offline', () => {
  atualizarStatusConexao();
  showToast('Modo offline ativado. Alterações serão sincronizadas ao conectar.', 'info');
});

let currentWorkspace = { id: '', code: '', metasPorMes: {}, cartoes: [] };
let currentUser = { id: '', name: '', email: '' };
let transactions = [];
const mesesNomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const agora = new Date();
let activeMonth = `${mesesNomes[agora.getMonth()]} ${agora.getFullYear()}`;
let showBigBalance = false; 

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

// ==========================================
// NAVEGAÇÃO DO FICHEIRO DE CONFIGURAÇÕES
// ==========================================

function switchConfigTab(tabName) {
  const abas = ['cartoes', 'metas', 'dados', 'membros'];
  abas.forEach(aba => {
    const btn = document.getElementById(`cfgTabBtn-${aba}`);
    const panel = document.getElementById(`cfgPanel-${aba}`);
    if (!btn || !panel) return;

    if (aba === tabName) {
      btn.className = "py-2.5 text-[10px] font-extrabold rounded-t-xl border-t border-x border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/30 text-brand-green -mb-[1px] transition";
      panel.classList.remove('hidden');
    } else {
      btn.className = "py-2.5 text-[10px] font-bold rounded-t-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition";
      panel.classList.add('hidden');
    }
  });
}

function openProfileModal(abaInicial = 'cartoes') {
  document.getElementById('profileModal').classList.remove('hidden');
  const labelMesModal = document.getElementById('labelModalMetasMes');
  if (labelMesModal) labelMesModal.innerText = `Definir Metas (${activeMonth})`;
  
  switchConfigTab(abaInicial);
  renderizarCartoesConfig();
  carregarMembrosDoGrupo();
  carregarDadosMetasNoConfig();
  calcularConversaoMetas('fixos');
}

function closeProfileModal() {
  document.getElementById('profileModal').classList.add('hidden');
}

// ==========================================
// GESTÃO DE CARTÕES DE CRÉDITO DO GRUPO
// ==========================================

function renderizarCartoesConfig() {
  const lista = document.getElementById('listaCartoesConfig');
  if (!lista) return;

  const cartoes = currentWorkspace.cartoes || [];
  if (cartoes.length === 0) {
    lista.innerHTML = `<p class="text-[10px] text-slate-400 text-center py-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800">Nenhum cartão cadastrado (usando padrão).</p>`;
    return;
  }

  lista.innerHTML = '';
  cartoes.forEach((c, idx) => {
    lista.innerHTML += `
      <div class="flex items-center justify-between bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs shadow-sm">
        <div>
          <span class="font-extrabold text-slate-700 dark:text-slate-200">💳 ${c.nome}</span>
          <span class="text-[10px] text-slate-400 ml-1.5">Fecha dia ${c.fechamento}</span>
        </div>
        <button type="button" onclick="removerCartaoGrupo(${idx})" class="text-slate-400 hover:text-rose-500 p-1"><i class="fa-solid fa-trash-can text-xs"></i></button>
      </div>
    `;
  });
}

async function adicionarCartaoGrupo(e) {
  e.preventDefault();
  const nome = document.getElementById('novoCartaoNome').value.trim();
  const fechamento = parseInt(document.getElementById('novoCartaoFechamento').value, 10);

  if (!nome || isNaN(fechamento) || fechamento < 1 || fechamento > 31) {
    showToast("Informe o nome e um dia de fechamento entre 1 e 31.", "error");
    return;
  }

  const cartoesAtuais = currentWorkspace.cartoes || [];
  if (cartoesAtuais.some(c => c.nome.toLowerCase() === nome.toLowerCase())) {
    showToast("Já existe um cartão com esse nome.", "error");
    return;
  }

  cartoesAtuais.push({ nome, fechamento });

  try {
    await executarOperacaoFirestore(
      db.collection('workspaces').doc(currentWorkspace.id).set({
        cartoes: cartoesAtuais
      }, { merge: true })
    );

    document.getElementById('novoCartaoNome').value = '';
    document.getElementById('novoCartaoFechamento').value = '';
    showToast(`Cartão ${nome} adicionado!`);
  } catch (err) {
    showToast("Erro ao salvar cartão.", "error");
  }
}

async function removerCartaoGrupo(index) {
  const cartoesAtuais = [...(currentWorkspace.cartoes || [])];
  cartoesAtuais.splice(index, 1);

  try {
    await executarOperacaoFirestore(
      db.collection('workspaces').doc(currentWorkspace.id).set({
        cartoes: cartoesAtuais
      }, { merge: true })
    );
    showToast("Cartão removido.");
  } catch (err) {
    showToast("Erro ao remover cartão.", "error");
  }
}

function atualizarOpcoesPagamentoFiltro() {
  const container = document.getElementById('filterPaymentChips');
  if (!container) return;

  const opcoes = [
    { valor: 'PIX', rotulo: '⚡ PIX' },
    { valor: 'Ticket Alimentação', rotulo: '🎫 Ticket Alimentação' },
    { valor: 'Cartão de Crédito', rotulo: '💳 Cartão (Geral)' },
  ];

  (currentWorkspace.cartoes || []).forEach(c => {
    opcoes.push({ valor: `Cartão: ${c.nome}`, rotulo: `💳 ${c.nome}` });
  });

  opcoes.push({ valor: 'Outros', rotulo: '🔄 Outros' });

  // Descarta seleções de cartões que já não existem.
  filtrosSelecionados.pagamento.forEach(v => {
    if (!opcoes.some(o => o.valor === v)) filtrosSelecionados.pagamento.delete(v);
  });

  container.innerHTML = opcoes.map(o => {
    const valorAttr = o.valor.replace(/"/g, '&quot;');
    const valorJs = o.valor.replace(/'/g, "\\'");
    return `<button type="button" onclick="toggleFiltroChip('pagamento', '${valorJs}', this)" data-filtro-grupo="pagamento" data-filtro-valor="${valorAttr}" class="filtro-chip bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm transition active:scale-95">${o.rotulo}</button>`;
  }).join('');
  atualizarVisualChips();
}

// ==========================================
// METAS E PERFIL
// ==========================================

function mesParaNumero(mesAnoStr) {
  if (!mesAnoStr) return -1;
  const [nomeMes, anoStr] = mesAnoStr.split(' ');
  const mesIdx = mesesNomes.indexOf(nomeMes);
  const ano = parseInt(anoStr, 10);
  if (mesIdx === -1 || isNaN(ano)) return -1;
  return ano * 12 + mesIdx;
}

function getMetasAtuais() {
  if (!currentWorkspace.metasPorMes) currentWorkspace.metasPorMes = {};
  if (currentWorkspace.metasPorMes[activeMonth]) {
    return currentWorkspace.metasPorMes[activeMonth];
  }

  // Procura a meta mais recente definida antes do mês ativo
  const alvoNum = mesParaNumero(activeMonth);
  let melhorMes = null;
  let maiorNum = -1;

  Object.keys(currentWorkspace.metasPorMes).forEach(mesKey => {
    const num = mesParaNumero(mesKey);
    if (num !== -1 && num <= alvoNum && num > maiorNum) {
      maiorNum = num;
      melhorMes = mesKey;
    }
  });

  if (melhorMes) {
    return currentWorkspace.metasPorMes[melhorMes];
  }

  return { fixos: 50, gerais: 30, lazer: 10, invest: 10 };
}

function mudarModoMetas(modo) {
  modoMetasAtual = modo;
  const btnPerc = document.getElementById('btnModoPerc');
  const btnDinheiro = document.getElementById('btnModoDinheiro');
  
  if (modo === 'perc') {
    btnPerc.className = "px-3 py-1 text-[10px] font-bold rounded-md bg-brand-green text-white transition";
    btnDinheiro.className = "px-3 py-1 text-[10px] font-bold rounded-md text-slate-600 dark:text-slate-300 transition";
  } else {
    btnDinheiro.className = "px-3 py-1 text-[10px] font-bold rounded-md bg-brand-green text-white transition";
    btnPerc.className = "px-3 py-1 text-[10px] font-bold rounded-md text-slate-600 dark:text-slate-300 transition";
  }
  carregarDadosMetasNoConfig();
  calcularConversaoMetas('fixos');
}

function carregarDadosMetasNoConfig() {
  const metas = getMetasAtuais();
  const currentTx = transactions.filter(t => t.month === activeMonth && t.confirmado);
  const income = currentTx.filter(t => (t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra')).reduce((s, t) => s + t.amount, 0);
  const baseEntradas = income > 0 ? income : 1;

  ['Fixos', 'Gerais', 'Lazer', 'Invest'].forEach(catKey => {
    const keyLower = catKey.toLowerCase();
    const pct = metas[keyLower] || 0;
    const valorDinheiro = baseEntradas * (pct / 100);

    const labelEl = document.getElementById(`labelUnidade${catKey}`);
    if (labelEl) labelEl.innerText = modoMetasAtual === 'perc' ? '%' : 'R$';
    
    const inputEl = document.getElementById(`cfgMeta${catKey}`);
    const subEl = document.getElementById(`subMeta${catKey}`);

    if (inputEl && subEl) {
      if (modoMetasAtual === 'perc') {
        inputEl.value = pct > 0 ? pct.toFixed(1) : '';
        subEl.innerText = `= R$ ${valorDinheiro.toFixed(2)}`;
      } else {
        inputEl.value = valorDinheiro > 0 ? valorDinheiro.toFixed(2) : '';
        subEl.innerText = `= ${pct.toFixed(1)}%`;
      }
    }
  });

  const errEl = document.getElementById('metaConfigErrorMsg');
  if (errEl) errEl.classList.add('hidden');
}

function calcularConversaoMetas(catKey) {
  const currentTx = transactions.filter(t => t.month === activeMonth && t.confirmado);
  const income = currentTx.filter(t => (t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra')).reduce((s, t) => s + t.amount, 0);
  const baseEntradas = income > 0 ? income : 1;

  const inputEl = document.getElementById(`cfgMeta${catKey.charAt(0).toUpperCase() + catKey.slice(1)}`);
  const subEl = document.getElementById(`subMeta${catKey.charAt(0).toUpperCase() + catKey.slice(1)}`);
  if (!inputEl || !subEl) return;

  const val = parseFloat(inputEl.value) || 0;

  if (modoMetasAtual === 'perc') {
    const emDinheiro = baseEntradas * (val / 100);
    subEl.innerText = `= R$ ${emDinheiro.toFixed(2)}`;
  } else {
    const emPerc = (val / baseEntradas) * 100;
    subEl.innerText = `= ${emPerc.toFixed(1)}%`;
  }

  const fixosVal = parseFloat(document.getElementById('cfgMetaFixos')?.value) || 0;
  const geraisVal = parseFloat(document.getElementById('cfgMetaGerais')?.value) || 0;
  const lazerVal = parseFloat(document.getElementById('cfgMetaLazer')?.value) || 0;
  const investVal = parseFloat(document.getElementById('cfgMetaInvest')?.value) || 0;

  const spanRestante = document.getElementById('metaTotalRestante');
  if (spanRestante) {
    if (modoMetasAtual === 'perc') {
      const somaPerc = fixosVal + geraisVal + lazerVal + investVal;
      const diferencaPerc = 100 - somaPerc;
      
      if (Math.abs(diferencaPerc) < 0.01) {
        spanRestante.innerHTML = `<span class="text-emerald-600 font-extrabold">✓ Total: 100%</span>`;
      } else if (diferencaPerc > 0) {
        spanRestante.innerHTML = `<span class="text-amber-600 font-bold">Faltam ${diferencaPerc.toFixed(1)}%</span>`;
      } else {
        spanRestante.innerHTML = `<span class="text-rose-600 font-bold">Passou ${Math.abs(diferencaPerc).toFixed(1)}%</span>`;
      }
    } else {
      const somaDinheiro = fixosVal + geraisVal + lazerVal + investVal;
      const diferencaDinheiro = baseEntradas - somaDinheiro;

      if (Math.abs(diferencaDinheiro) < 0.01) {
        spanRestante.innerHTML = `<span class="text-emerald-600 font-extrabold">✓ Total: R$ ${baseEntradas.toFixed(2)}</span>`;
      } else if (diferencaDinheiro > 0) {
        spanRestante.innerHTML = `<span class="text-amber-600 font-bold">Faltam R$ ${diferencaDinheiro.toFixed(2)}</span>`;
      } else {
        spanRestante.innerHTML = `<span class="text-rose-600 font-bold">Passou R$ ${Math.abs(diferencaDinheiro).toFixed(2)}</span>`;
      }
    }
  }
}

async function salvarMetasGrupoConfig(e) {
  e.preventDefault();
  const currentTx = transactions.filter(t => t.month === activeMonth && t.confirmado);
  const income = currentTx.filter(t => (t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra')).reduce((s, t) => s + t.amount, 0);
  const baseEntradas = income > 0 ? income : 1;

  let fixosInput = document.getElementById('cfgMetaFixos').value;
  let geraisInput = document.getElementById('cfgMetaGerais').value;
  let lazerInput = document.getElementById('cfgMetaLazer').value;
  let investInput = document.getElementById('cfgMetaInvest').value;

  const errorDiv = document.getElementById('metaConfigErrorMsg');

  if (fixosInput === '' || geraisInput === '' || lazerInput === '' || investInput === '') {
    errorDiv.innerText = "Preencha obrigatoriamente todos os 4 campos de metas.";
    errorDiv.classList.remove('hidden');
    return;
  }

  let fixos = parseFloat(fixosInput);
  let gerais = parseFloat(geraisInput);
  let lazer = parseFloat(lazerInput);
  let invest = parseFloat(investInput);

  let somaCalculada = 0;
  if (modoMetasAtual === 'dinheiro') {
    const somaDinheiro = fixos + gerais + lazer + invest;
    somaCalculada = Math.round((somaDinheiro / baseEntradas) * 10000) / 100;
    fixos = (fixos / baseEntradas) * 100;
    gerais = (gerais / baseEntradas) * 100;
    lazer = (lazer / baseEntradas) * 100;
    invest = (invest / baseEntradas) * 100;
  } else {
    somaCalculada = Math.round((fixos + gerais + lazer + invest) * 100) / 100;
  }

  if (Math.abs(somaCalculada - 100) > 0.1) {
    errorDiv.innerText = `A soma total das metas deve ser exatamente 100%. Atualmente está em ${somaCalculada.toFixed(1)}%.`;
    errorDiv.classList.remove('hidden');
    return;
  }

  errorDiv.classList.add('hidden');

  try {
    const novasMetasMes = { fixos, gerais, lazer, invest };
    if (!currentWorkspace.metasPorMes) currentWorkspace.metasPorMes = {};

    // Remove metas customizadas de meses futuros para que todos sigam o novo padrão
    const alvoNum = mesParaNumero(activeMonth);
    Object.keys(currentWorkspace.metasPorMes).forEach(mesKey => {
      if (mesParaNumero(mesKey) > alvoNum) {
        delete currentWorkspace.metasPorMes[mesKey];
      }
    });

    currentWorkspace.metasPorMes[activeMonth] = novasMetasMes;

    // Usa update para substituir o mapa metasPorMes inteiro (garantindo a limpeza dos meses futuros)
    await executarOperacaoFirestore(
      db.collection('workspaces').doc(currentWorkspace.id).update({
        metasPorMes: currentWorkspace.metasPorMes
      })
    );

    closeProfileModal();
    renderAll();
    showToast(`Metas atualizadas para ${activeMonth} e meses seguintes!`);
  } catch (err) {
    console.error(err);
    showToast("Erro ao salvar metas.", "error");
  }
}

async function deixarGrupo() {
  if (!navigator.onLine) {
    showToast("Conecte-se à internet para sair do grupo.", "error");
    return;
  }

  try {
    const wsIdAtual = currentWorkspace.id;
    const uidAtual = currentUser.id;

    const membrosSnapshot = await db.collection('users').where('workspaceId', '==', wsIdAtual).get();
    const éOUltimo = membrosSnapshot.size <= 1;

    const resp = await showConfirmDialog({
      title: éOUltimo ? 'Apagar Grupo?' : 'Sair do Grupo?',
      text: éOUltimo 
        ? 'Você é o último membro. Se sair, todos os dados financeiros deste grupo serão apagados permanentemente.'
        : 'Tem certeza que deseja sair deste grupo compartilhado?',
      confirmText: 'Sim, Sair',
      isDanger: true
    });

    if (resp !== 'confirm') return;

    // Ordem importa com as regras do Firestore (firestore.rules):
    // apagar os dados do grupo ANTES de remover o proprio workspaceId.
    // Se remover primeiro, o utilizador deixa de ser membro e as
    // regras passam a negar a eliminacao das transacoes e do grupo.
    if (éOUltimo) {
      const batch = db.batch();
      const txsQuery = await db.collection('transacoes').where('workspaceId', '==', wsIdAtual).get();
      txsQuery.forEach(doc => batch.delete(doc.ref));

      // Apaga também o convite do grupo, para o código não
      // continuar a dar entrada num grupo que deixou de existir.
      if (currentWorkspace.code && !codigoConviteAntigo(currentWorkspace.code)) {
        batch.delete(db.collection('convites').doc(currentWorkspace.code));
      }

      const wsRef = db.collection('workspaces').doc(wsIdAtual);
      batch.delete(wsRef);

      await batch.commit();
    }

    await db.collection('users').doc(uidAtual).update({
      workspaceId: firebase.firestore.FieldValue.delete(),
      workspaceCode: firebase.firestore.FieldValue.delete()
    });

    localStorage.removeItem('nossoBolsoSession');
    showToast("Você saiu do grupo.");
    setTimeout(() => window.location.reload(), 800);
  } catch (err) {
    console.error(err);
    showToast("Erro ao tentar deixar o grupo.", "error");
  }
}

// ==========================================
// CÓDIGO DE CONVITE DO GRUPO (6 letras/números)
// ==========================================
// Antes o código tinha 4 números e qualquer conta logada podia
// listar todos os grupos e ver os códigos. Agora o código tem
// 6 caracteres (letras e números, sem 0/O/1/I para não confundir)
// e vive num documento próprio em `convites`, com o código como
// ID do documento. Para entrar, o app busca o convite direto
// pelo código — sem listar grupos. Quem não souber o código
// não consegue nem descobrir que o grupo existe: são mais de
// 1 bilhão de combinações possíveis.
// Alfabeto com 32 caracteres: 32^6 = 1.073.741.824 códigos.
//
// Entrar no grupo tem 2 passos: quem pede o código envia um
// pedido (coleção `solicitacoes`) e só entra depois de quem
// criou o grupo aprovar no popup — ou, se quem criou já saiu
// do grupo, de quem está há mais tempo no grupo. Quem pede
// acompanha o pedido e entra sozinho quando for aprovado.
const ALFABETO_CODIGO_CONVITE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function gerarCodigoConvite() {
  let codigo = '';
  const alfabeto = ALFABETO_CODIGO_CONVITE;
  if (window.crypto && window.crypto.getRandomValues) {
    const numeros = new Uint32Array(6);
    window.crypto.getRandomValues(numeros);
    for (let i = 0; i < 6; i++) codigo += alfabeto[numeros[i] % alfabeto.length];
  } else {
    for (let i = 0; i < 6; i++) codigo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  return codigo;
}

// Gera um código que ainda não existe em `convites`.
// Devolve null se não conseguir em 10 tentativas.
async function gerarCodigoConviteUnico() {
  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const codigo = gerarCodigoConvite();
    const doc = await db.collection('convites').doc(codigo).get();
    if (!doc.exists) return codigo;
  }
  return null;
}

function codigoConviteAntigo(codigo) {
  // Código antigo: 4 números. Código novo: 6 letras/números.
  return !codigo || codigo === '----' || codigo.length !== 6;
}

// Atualiza o código mostrado na tela e guardado no aparelho.
function atualizarCodigoNaTela(novoCodigo) {
  currentWorkspace.code = novoCodigo;
  const el = document.getElementById('profileWorkspaceCodeDisplay');
  if (el) el.innerText = novoCodigo;
  const sessao = JSON.parse(localStorage.getItem('nossoBolsoSession') || 'null');
  if (sessao) {
    sessao.workspaceCode = novoCodigo;
    localStorage.setItem('nossoBolsoSession', JSON.stringify(sessao));
  }
}

// Migração do grupo atual: quem ainda tem o código antigo de
// 4 números ganha um convite novo de 6 caracteres na primeira
// vez que abre o app depois desta atualização. O código antigo
// deixa de funcionar para entrar no grupo — só quem tiver o
// código novo entra. Se o outro membro já migrou, este aparelho
// só passa a mostrar o código novo (o outro membro atualiza o
// dele sozinho quando abrir o app). Aproveita e grava quem criou
// o grupo (criadoPor), que é quem aprova novos pedidos de entrada.
async function migrarCodigoConviteAntigo() {
  try {
    const wsRef = db.collection('workspaces').doc(currentWorkspace.id);
    const wsDoc = await wsRef.get();
    if (!wsDoc.exists) return;

    const codigoAtual = wsDoc.data().code || '';
    if (codigoAtual && !codigoConviteAntigo(codigoAtual)) {
      // Já migrado por outro membro/aparelho: sincroniza este aparelho.
      if (!wsDoc.data().criadoPor) {
        await wsRef.update({ criadoPor: currentWorkspace.id.replace('ws_', '') }).catch(() => {});
      }
      if (codigoAtual !== currentWorkspace.code) {
        await db.collection('users').doc(currentUser.id).set(
          { workspaceCode: codigoAtual }, { merge: true });
        atualizarCodigoNaTela(codigoAtual);
      }
      return;
    }

    const novoCodigo = await gerarCodigoConviteUnico();
    if (!novoCodigo) return;

    await db.collection('convites').doc(novoCodigo).set({
      workspaceId: currentWorkspace.id,
      criadoPor: currentUser.id,
      criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      ativo: true
    });
    const atualizacaoWs = { code: novoCodigo };
    if (!wsDoc.data().criadoPor) {
      atualizacaoWs.criadoPor = currentWorkspace.id.replace('ws_', '');
    }
    await wsRef.update(atualizacaoWs);
    await db.collection('users').doc(currentUser.id).set(
      { workspaceCode: novoCodigo }, { merge: true });
    atualizarCodigoNaTela(novoCodigo);
  } catch (err) {
    // A migração é silenciosa: o grupo continua a funcionar e
    // tenta de novo na próxima abertura do app.
    console.error('Migração do código do grupo falhou:', err);
  }
}

// Gera um código novo e invalida o antigo. O outro membro do
// grupo vê o código novo quando abrir o app de novo.
async function gerarNovoCodigoConvite() {
  if (!navigator.onLine) {
    showToast("Conecte-se à internet para gerar um novo código.", "error");
    return;
  }

  const resp = await showConfirmDialog({
    title: 'Gerar novo código?',
    text: 'O código atual deixa de funcionar. Quem tiver o código antigo não entra mais no grupo. A outra pessoa do grupo precisa abrir o app de novo para ver o código novo.',
    confirmText: 'Sim, gerar novo'
  });
  if (resp !== 'confirm') return;

  try {
    const codigoAntigo = currentWorkspace.code;
    const novoCodigo = await gerarCodigoConviteUnico();
    if (!novoCodigo) {
      showToast("Não foi possível gerar o código. Tente novamente.", "error");
      return;
    }

    await db.collection('convites').doc(novoCodigo).set({
      workspaceId: currentWorkspace.id,
      criadoPor: currentUser.id,
      criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      ativo: true
    });
    await db.collection('workspaces').doc(currentWorkspace.id).update({ code: novoCodigo });
    await db.collection('users').doc(currentUser.id).set(
      { workspaceCode: novoCodigo }, { merge: true });

    if (codigoAntigo && !codigoConviteAntigo(codigoAntigo) && codigoAntigo !== novoCodigo) {
      await db.collection('convites').doc(codigoAntigo).delete().catch(() => {});
    }

    atualizarCodigoNaTela(novoCodigo);
    showToast(`Novo código gerado: ${novoCodigo}`);
  } catch (err) {
    console.error(err);
    showToast("Erro ao gerar novo código.", "error");
  }
}

async function criarNovoWorkspace() {
  if (!navigator.onLine) {
    mostrarSetupMsg("Conecte-se à internet para criar um novo grupo.", "erro");
    return;
  }

  try {
    mostrarSetupMsg("A gerar novo grupo...", "info");
    const novoCodigo = await gerarCodigoConviteUnico();
    if (!novoCodigo) {
      mostrarSetupMsg("Não foi possível gerar o código. Tente novamente.", "erro");
      return;
    }

    const workspaceId = 'ws_' + currentUser.id;
    const metasPadrao = { fixos: 50, gerais: 30, lazer: 10, invest: 10 };

    await db.collection('workspaces').doc(workspaceId).set({
      code: novoCodigo,
      criadoPor: currentUser.id,
      metasPorMes: { [activeMonth]: metasPadrao },
      cartoes: [],
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    await db.collection('users').doc(currentUser.id).set({
      workspaceId: workspaceId,
      workspaceCode: novoCodigo,
      email: currentUser.email,
      status: 'approved'
    }, { merge: true });

    // O convite é criado depois do doc do utilizador, porque a
    // regra do Firestore só deixa criar convite quem já é membro.
    await db.collection('convites').doc(novoCodigo).set({
      workspaceId: workspaceId,
      criadoPor: currentUser.id,
      criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
      ativo: true
    });

    currentWorkspace.id = workspaceId;
    currentWorkspace.code = novoCodigo;
    currentWorkspace.metasPorMes = { [activeMonth]: metasPadrao };

    localStorage.setItem('nossoBolsoSession', JSON.stringify({
      uid: currentUser.id,
      status: 'approved',
      workspaceId: workspaceId,
      workspaceCode: novoCodigo,
      carteiraLivreSaldos: carteiraLivreSaldos
    }));

    document.getElementById('setupWorkspaceModal').classList.add('hidden');
    initUserSession();
  } catch (err) {
    console.error("Erro detalhado ao criar grupo:", err);
    mostrarSetupMsg("Erro: " + (err.message || "Tente novamente."), "erro");
  }
}

async function entrarGrupoExistente() {
  if (!navigator.onLine) {
    mostrarSetupMsg("Conecte-se à internet para entrar em um grupo.", "erro");
    return;
  }

  const codigoInput = document.getElementById('inputWorkspaceCode').value.trim().toUpperCase();
  if (!codigoInput || codigoInput.length !== 6) {
    mostrarSetupMsg("Digite o código de convite com 6 letras e números.", "erro");
    return;
  }

  try {
    mostrarSetupMsg("A procurar grupo...", "info");
    // Busca direta pelo código, sem listar grupos: quem não
    // souber o código exato não encontra o grupo.
    const conviteDoc = await db.collection('convites').doc(codigoInput).get();

    if (!conviteDoc.exists || conviteDoc.data().ativo !== true) {
      mostrarSetupMsg("Código de convite não encontrado. Verifique com o seu familiar/sócio.", "erro");
      return;
    }

    const targetWorkspaceId = conviteDoc.data().workspaceId;

    // Um pedido por utilizador (o documento tem o uid como ID).
    // Se já houver um pedido pendente, só passa a acompanhá-lo.
    const pedidoRef = db.collection('solicitacoes').doc(currentUser.id);
    const pedidoExistente = await pedidoRef.get();
    if (pedidoExistente.exists && pedidoExistente.data().status === 'pendente') {
      if (pedidoExistente.data().workspaceId === targetWorkspaceId) {
        mostrarSetupMsg("Pedido já enviado. Aguarde a aprovação de quem criou o grupo.", "info");
        mostrarBotaoCancelarPedido(true);
        aguardarAprovacao(targetWorkspaceId, codigoInput);
        return;
      }
      await pedidoRef.delete();
    }

    // Envia o pedido de entrada. Ninguém entra direto com o
    // código: quem criou o grupo precisa aprovar no popup.
    await pedidoRef.set({
      workspaceId: targetWorkspaceId,
      codigo: codigoInput,
      userId: currentUser.id,
      email: currentUser.email,
      status: 'pendente',
      criadoEm: firebase.firestore.FieldValue.serverTimestamp()
    });

    mostrarSetupMsg("Pedido enviado! Quem criou o grupo vai receber um aviso para aprovar a sua entrada.", "info");
    mostrarBotaoCancelarPedido(true);
    aguardarAprovacao(targetWorkspaceId, codigoInput);
  } catch (err) {
    console.error("Erro detalhado ao entrar no grupo:", err);
    mostrarSetupMsg("Erro: " + (err.message || "Tente novamente."), "erro");
  }
}

function mostrarBotaoCancelarPedido(mostrar) {
  const btn = document.getElementById('btnCancelarPedido');
  if (btn) btn.classList.toggle('hidden', !mostrar);
}

async function cancelarSolicitacaoEntrada() {
  try {
    if (listenerPedidoEntrada) { listenerPedidoEntrada(); listenerPedidoEntrada = null; }
    await db.collection('solicitacoes').doc(currentUser.id).delete();
    mostrarBotaoCancelarPedido(false);
    mostrarSetupMsg("Pedido cancelado. Pode tentar outro código quando quiser.", "info");
  } catch (err) {
    console.error(err);
    mostrarSetupMsg("Erro ao cancelar o pedido.", "erro");
  }
}

// Quando o utilizador volta ao app com um pedido pendente,
// mostra o aviso de espera e volta a acompanhar o pedido.
async function verificarPedidoPendenteAoEntrar() {
  try {
    const doc = await db.collection('solicitacoes').doc(currentUser.id).get();
    if (!doc.exists) return;
    // Se o pedido já foi aprovado enquanto o app estava fechado,
    // aguardarAprovacao completa a entrada logo que o ouvir.
    if (doc.data().status === 'pendente' || doc.data().status === 'aprovado') {
      mostrarSetupMsg("Pedido enviado! Quem criou o grupo vai receber um aviso para aprovar a sua entrada.", "info");
      mostrarBotaoCancelarPedido(true);
      aguardarAprovacao(doc.data().workspaceId, doc.data().codigo);
    } else if (doc.data().status === 'recusado') {
      await db.collection('solicitacoes').doc(currentUser.id).delete().catch(() => {});
      mostrarSetupMsg("O pedido de entrada foi recusado. Fale com quem criou o grupo.", "erro");
    }
  } catch (err) {
    console.error(err);
  }
}

let listenerPedidoEntrada = null;

// Acompanha o próprio pedido de entrada em tempo real. Quando
// quem criou o grupo aprova, é o próprio aparelho de quem pediu
// que entra no grupo (cada um só pode editar o seu próprio doc
// em `users`, por isso a aprovação não escreve no doc de outro).
function aguardarAprovacao(workspaceId, codigo) {
  if (listenerPedidoEntrada) listenerPedidoEntrada();
  listenerPedidoEntrada = db.collection('solicitacoes').doc(currentUser.id)
    .onSnapshot(async (doc) => {
      if (!doc.exists) return;
      const dados = doc.data();
      if (dados.status === 'aprovado') {
        if (listenerPedidoEntrada) { listenerPedidoEntrada(); listenerPedidoEntrada = null; }
        await db.collection('users').doc(currentUser.id).set({
          workspaceId: workspaceId,
          workspaceCode: codigo,
          email: currentUser.email,
          status: 'approved'
        }, { merge: true });
        await db.collection('solicitacoes').doc(currentUser.id).delete().catch(() => {});

        currentWorkspace.id = workspaceId;
        currentWorkspace.code = codigo;

        localStorage.setItem('nossoBolsoSession', JSON.stringify({
          uid: currentUser.id,
          status: 'approved',
          workspaceId: workspaceId,
          workspaceCode: codigo,
          carteiraLivreSaldos: carteiraLivreSaldos
        }));

        mostrarBotaoCancelarPedido(false);
        document.getElementById('setupWorkspaceModal').classList.add('hidden');
        showToast("Entrada aprovada! Bem-vindo ao grupo.");
        initUserSession();
      } else if (dados.status === 'recusado') {
        if (listenerPedidoEntrada) { listenerPedidoEntrada(); listenerPedidoEntrada = null; }
        await db.collection('solicitacoes').doc(currentUser.id).delete().catch(() => {});
        mostrarBotaoCancelarPedido(false);
        mostrarSetupMsg("O pedido de entrada foi recusado. Fale com quem criou o grupo.", "erro");
      }
    }, (err) => console.error('Erro a acompanhar pedido de entrada:', err));
}

// ==========================================
// APROVAÇÃO DE PEDIDOS DE ENTRADA (popup)
// ==========================================
// O popup só aparece para quem criou o grupo. Se quem criou já
// saiu do grupo, aparece para quem está há mais tempo no grupo.
let listenerSolicitacoes = null;
let solicitacaoAtualId = null;

async function souAprovadorDoGrupo() {
  const wsId = currentWorkspace.id;
  let criadoPor = wsId.startsWith('ws_') ? wsId.slice(3) : null;
  try {
    const wsDoc = await db.collection('workspaces').doc(wsId).get();
    if (wsDoc.exists && wsDoc.data().criadoPor) criadoPor = wsDoc.data().criadoPor;
  } catch (err) {
    console.error(err);
  }
  if (criadoPor && criadoPor === currentUser.id) return true;

  // Quem criou saiu do grupo: aprova quem está há mais tempo.
  try {
    const membros = await db.collection('users').where('workspaceId', '==', wsId).get();
    let maisAntigoId = null;
    let menorData = Infinity;
    membros.forEach(d => {
      const data = d.data().createdAt;
      const ts = (data && data.toMillis) ? data.toMillis() : 0;
      if (ts < menorData) { menorData = ts; maisAntigoId = d.id; }
    });
    return maisAntigoId === currentUser.id;
  } catch (err) {
    console.error(err);
    return false;
  }
}

function verificarSolicitacoesPendentes() {
  if (!navigator.onLine || !currentWorkspace.id) return;
  if (listenerSolicitacoes) return;
  listenerSolicitacoes = db.collection('solicitacoes')
    .where('workspaceId', '==', currentWorkspace.id)
    .where('status', '==', 'pendente')
    .onSnapshot(async (snap) => {
      if (snap.empty) { fecharSolicitacaoModal(); return; }
      const souAprovador = await souAprovadorDoGrupo();
      if (!souAprovador) return;
      const doc = snap.docs[0];
      solicitacaoAtualId = doc.id;
      document.getElementById('solicitacaoEmail').innerText = doc.data().email || 'alguém';
      document.getElementById('solicitacaoModal').classList.remove('hidden');
    }, (err) => console.error('Erro a acompanhar pedidos de entrada:', err));
}

function fecharSolicitacaoModal() {
  solicitacaoAtualId = null;
  const modal = document.getElementById('solicitacaoModal');
  if (modal) modal.classList.add('hidden');
}

async function aprovarSolicitacao() {
  if (!solicitacaoAtualId) return;
  try {
    await db.collection('solicitacoes').doc(solicitacaoAtualId).update({ status: 'aprovado' });
    fecharSolicitacaoModal();
    showToast("Entrada aprovada!");
  } catch (err) {
    console.error(err);
    showToast("Erro ao aprovar. Tente novamente.", "error");
  }
}

async function recusarSolicitacao() {
  if (!solicitacaoAtualId) return;
  try {
    await db.collection('solicitacoes').doc(solicitacaoAtualId).update({ status: 'recusado' });
    fecharSolicitacaoModal();
    showToast("Pedido recusado.", "info");
  } catch (err) {
    console.error(err);
    showToast("Erro ao recusar. Tente novamente.", "error");
  }
}
function mostrarSetupMsg(texto, tipo) {
  const div = document.getElementById('setupMsg');
  div.className = `text-xs font-semibold text-center p-2 rounded-xl block mt-2 ${
    tipo === 'erro' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'
  }`;
  div.innerText = texto;
  div.classList.remove('hidden');
}

function changeActiveMonthCombo() {
  const mesSelect = document.getElementById('selectMonth').value;
  const anoSelect = document.getElementById('selectYear').value;
  activeMonth = `${mesSelect} ${anoSelect}`;
  renderAll();
  renderCarteiraLivre(); 
}

function initUserSession() {
  const partesAtivas = activeMonth.split(' ');
  if (partesAtivas.length === 2) {
    const mEl = document.getElementById('selectMonth');
    const yEl = document.getElementById('selectYear');
    if (mEl) mEl.value = partesAtivas[0];
    if (yEl) yEl.value = partesAtivas[1];
  }

  document.getElementById('headerUserName').innerText = currentUser.name;
  document.getElementById('profileWorkspaceCodeDisplay').innerText = currentWorkspace.code;

  // Passa a avisar (popup) quando alguém pedir para entrar no grupo.
  verificarSolicitacoesPendentes();

  renderSubCatCheckboxes();
  atualizarOpcoesPagamentoFiltro();
  renderAll();
  carregarDadosDoBanco();
  ouvinteWorkspaceWorkspace();
  carregarMembrosDoGrupo();
  ouvinteCarteiraLivre();
}

function toggleFiltroAvancado() {
  const caixa = document.getElementById('containerFiltroAvancado');
  const fundo = document.getElementById('filtroBackdrop');
  if (caixa) {
    caixa.classList.toggle('hidden');
  }
  if (fundo) {
    fundo.classList.toggle('hidden');
  }
}

function fecharFiltroAvancado() {
  const caixa = document.getElementById('containerFiltroAvancado');
  const fundo = document.getElementById('filtroBackdrop');
  if (caixa) caixa.classList.add('hidden');
  if (fundo) fundo.classList.add('hidden');
}

const subcategoriasDisponiveis = [
  'Transporte',
  'Alimentação',
  'Telefonia',
  'Serviços Públicos',
  'Outros'
];

function renderSubCatCheckboxes() {
  const container = document.getElementById('filterSubCatCheckboxes');
  if (!container) return;
  container.innerHTML = '';
  subcategoriasDisponiveis.forEach(sub => {
    container.innerHTML += `
      <label class="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
        <input type="checkbox" value="${sub}" onchange="renderTransactionsList()" class="subcat-filter-checkbox rounded text-brand-green focus:ring-0 w-3.5 h-3.5" />
        <span class="truncate">${sub}</span>
      </label>
    `;
  });
}

function ouvinteWorkspaceWorkspace() {
  if (!currentWorkspace.id) return;
  db.collection('workspaces').doc(currentWorkspace.id)
    .onSnapshot((doc) => {
      if (doc.exists) {
        const data = doc.data();
        if (data.metasPorMes) currentWorkspace.metasPorMes = data.metasPorMes;
        currentWorkspace.cartoes = data.cartoes || [];
        renderizarCartoesConfig();
        atualizarOpcoesPagamentoFiltro();
        renderAll();
      }
    });
}

async function carregarMembrosDoGrupo() {
  const containerMembros = document.getElementById('workspaceMembersList');
  const containerChipsMembro = document.getElementById('filterMemberChips');
  if (!containerMembros || !currentWorkspace.id) return;

  try {
    const membrosSnapshot = await db.collection('users').where('workspaceId', '==', currentWorkspace.id).get();
    containerMembros.innerHTML = '';
    if (containerChipsMembro) {
      containerChipsMembro.innerHTML = '';
    }

    if (membrosSnapshot.empty) {
      containerMembros.innerHTML = `<div class="text-slate-400 text-center py-2 text-xs font-bold">Nenhum membro encontrado.</div>`;
      return;
    }

    membrosSnapshot.forEach(doc => {
      const dadosMembro = doc.data();
      const emailMembro = dadosMembro.email || 'Utilizador';
      const nomeMembro = emailMembro.split('@')[0];
      const ehVoce = emailMembro === currentUser.email ? ' (Você)' : '';

      containerMembros.innerHTML += `
        <div class="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800">
          <span class="font-extrabold text-slate-700 dark:text-slate-200 truncate text-xs"><i class="fa-solid fa-user-circle text-blue-500 text-sm mr-2"></i>${emailMembro}${ehVoce}</span>
          <span class="text-[9px] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-400 px-2 py-1 rounded-md font-extrabold">Ativo</span>
        </div>
      `;

      if (containerChipsMembro) {
        containerChipsMembro.innerHTML += `<button type="button" onclick="toggleFiltroChip('membro', '${emailMembro}', this)" data-filtro-grupo="membro" data-filtro-valor="${emailMembro}" class="filtro-chip bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm transition active:scale-95">👤 ${nomeMembro}${ehVoce}</button>`;
      }
    });

    // Descarta seleções de membros que já não estão no grupo.
    const emailsAtuais = [];
    membrosSnapshot.forEach(doc => { if (doc.data().email) emailsAtuais.push(doc.data().email); });
    filtrosSelecionados.membro.forEach(email => {
      if (!emailsAtuais.includes(email)) filtrosSelecionados.membro.delete(email);
    });
    atualizarVisualChips();
  } catch (err) {
    console.log("Erro carregar membros", err);
  }
}

function carregarDadosDoBanco() {
  if (!currentWorkspace.id) return;
  db.collection('transacoes')
    .where('workspaceId', '==', currentWorkspace.id)
    .onSnapshot({ includeMetadataChanges: true }, (snapshot) => {
      transactions = [];
      snapshot.forEach((doc) => {
        const data = doc.data({ serverTimestamps: 'estimate' });
        transactions.push({
          id: doc.id,
          ...data,
          isOffline: doc.metadata.hasPendingWrites
        });
      });
      renderAll();
    });
}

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
        type, cat, subCat, paymentMethod, tipoCartao,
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
          type, cat, subCat, paymentMethod, tipoCartao,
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
          type, cat, subCat, paymentMethod, tipoCartao,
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
  const containerRec = document.getElementById('containerRecorrencia');
  const selectPayment = document.getElementById('txPaymentMethod');

  if (!selectCat || !selectPayment) return;

  if (radioEntrada && radioEntrada.checked) {
    if (labelEntrada) labelEntrada.className = "w-1/2 text-center py-2.5 text-xs font-extrabold rounded-[1rem] cursor-pointer bg-white dark:bg-slate-900 text-brand-green shadow-sm transition";
    if (labelSaida) labelSaida.className = "w-1/2 text-center py-2.5 text-xs font-extrabold rounded-[1rem] cursor-pointer text-slate-500 dark:text-slate-400 transition";
    
    if (containerSubCat) containerSubCat.classList.add('hidden');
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

// ==========================================
// RENDERIZAÇÃO GERAL E GRÁFICOS
// ==========================================

function renderAll() {
  const currentTxConfirmadas = transactions.filter(t => t.month === activeMonth && t.confirmado === true);

  const income = currentTxConfirmadas.filter(t => t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra').reduce((s, t) => s + t.amount, 0);
  const expense = currentTxConfirmadas.filter(t => t.type === 'EXPENSE' && t.cat !== 'Salário' && t.cat !== 'Renda Extra').reduce((s, t) => s + t.amount, 0);
  const balance = income - expense;

  const statIncome = document.getElementById('statIncome');
  const statExpense = document.getElementById('statExpense');
  const statBigBalance = document.getElementById('statBigBalance');

  if (statIncome) statIncome.innerText = showBigBalance ? `R$ ${income.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
  if (statExpense) statExpense.innerText = showBigBalance ? `R$ ${expense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
  if (statBigBalance) statBigBalance.innerText = showBigBalance ? `R$ ${balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : `•••••`;

  const fixed = currentTxConfirmadas.filter(t => t.cat === 'Gastos Fixos').reduce((a, b) => a + b.amount, 0);
  const general = currentTxConfirmadas.filter(t => t.cat === 'Gastos Gerais').reduce((a, b) => a + b.amount, 0);
  const leisure = currentTxConfirmadas.filter(t => t.cat === 'Lazer').reduce((a, b) => a + b.amount, 0);
  const invest = currentTxConfirmadas.filter(t => t.cat === 'Investimentos').reduce((a, b) => a + b.amount, 0);

  const metas = getMetasAtuais();
  const baseEntradas = income > 0 ? income : 1; 

  const criarCardMetaVisualNovo = (titulo, icone, corBgIcon, corTextoIcon, corBarra, gasto, pctMeta, extraClass = 'rounded-[1rem]') => {
    const metaEmReais = baseEntradas * (pctMeta / 100);
    const pctGasto = metaEmReais > 0 ? (gasto / metaEmReais) * 100 : 0;
    const barraPreenchida = Math.min(pctGasto, 100);
    // Compara em centavos: sem arredondar, um gasto exatamente
    // igual à meta podia parecer maior por erro de conta
    // (ex.: 2500,0000000000005 em vez de 2500,00) e mostrar
    // "estourou" sem ter estourado. Só estoura acima da meta.
    const excessoReais = Math.round((gasto - metaEmReais) * 100) / 100;
    const estourada = metaEmReais > 0 && excessoReais > 0;
    const quaseLa = !estourada && pctGasto >= 90;
    const corBarraFinal = estourada ? '#e11d48' : corBarra;
    const bordaCard = estourada
      ? 'border-rose-300 dark:border-rose-500/60 ring-1 ring-rose-200 dark:ring-rose-500/30'
      : 'border-slate-100 dark:border-slate-700';
    const txtGasto = showBigBalance ? `R$ ${gasto.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
    const txtMeta = showBigBalance ? `R$ ${metaEmReais.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
    const txtPerc = showBigBalance ? `${pctGasto.toFixed(0)}%` : '••%';
    const txtAviso = estourada
      ? (showBigBalance ? `Passou R$ ${excessoReais.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} da meta` : 'Passou da meta!')
      : (quaseLa ? 'Quase lá, falta pouco' : '');
    const corAviso = estourada
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-amber-600 dark:text-amber-400';
    const corPerc = estourada ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300';

    return `
      <div onclick="filtrarPorCategoria('${titulo}')" class="bg-slate-50 dark:bg-slate-800 p-2 border ${bordaCard} relative cursor-pointer hover:scale-[1.02] active:scale-95 transition-transform flex flex-col justify-between ${extraClass}">
        <div class="flex items-center gap-1.5 mb-1.5">
          <div class="w-5 h-5 rounded-full flex items-center justify-center text-[9px] ${corBgIcon} ${corTextoIcon}">
            <i class="fa-solid ${icone}"></i>
          </div>
          <span class="text-[10px] font-bold text-slate-700 dark:text-slate-200">${titulo}</span>
          ${estourada ? '<i class="fa-solid fa-triangle-exclamation text-rose-500 text-[10px]"></i>' : ''}
          <span class="ml-auto text-[13px] font-black text-slate-800 dark:text-slate-100">${Number(pctMeta.toFixed(2))}%</span>
        </div>
        <div>
          <div class="text-[17px] font-black text-slate-900 dark:text-white leading-tight truncate">${txtGasto}</div>
          <div class="text-[8px] font-medium text-slate-400 dark:text-slate-500 mt-0.5 truncate">Meta: ${txtMeta}</div>
          ${txtAviso ? `<div class="text-[8px] font-extrabold ${corAviso} mt-0.5 truncate">${txtAviso}</div>` : ''}
        </div>
        <div class="flex items-center gap-1.5 mt-2">
          <div class="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
            <div class="h-full rounded-full transition-all duration-300" style="width: ${barraPreenchida}%; background-color: ${corBarraFinal};"></div>
          </div>
          <span class="text-[8px] font-black ${corPerc}">${txtPerc}</span>
        </div>
      </div>
    `;
  };

  // Faixa de aviso + toast quando uma meta estoura.
  const categoriasMetas = [
    { titulo: 'Gastos Fixos', gasto: fixed, pctMeta: metas.fixos },
    { titulo: 'Gastos Gerais', gasto: general, pctMeta: metas.gerais },
    { titulo: 'Lazer', gasto: leisure, pctMeta: metas.lazer },
    { titulo: 'Investimentos', gasto: invest, pctMeta: metas.invest }
  ];
  const metasEstouradas = categoriasMetas
    .map(c => ({ titulo: c.titulo, excesso: Math.round((c.gasto - baseEntradas * (c.pctMeta / 100)) * 100) / 100, metaEmReais: baseEntradas * (c.pctMeta / 100) }))
    .filter(c => c.metaEmReais > 0 && c.excesso > 0);
  atualizarAlertaMetas(metasEstouradas);

  const containerCat = document.getElementById('cardsCategoryContainer');
  if (containerCat) {
    containerCat.innerHTML = `
      ${criarCardMetaVisualNovo('Gastos Fixos', 'fa-bullseye', 'bg-blue-50 dark:bg-blue-900/30', 'text-blue-600 dark:text-blue-400', '#2563eb', fixed, metas.fixos)}
      ${criarCardMetaVisualNovo('Gastos Gerais', 'fa-star', 'bg-amber-50 dark:bg-amber-900/30', 'text-amber-500 dark:text-amber-400', '#10b981', general, metas.gerais)}
      ${criarCardMetaVisualNovo('Lazer', 'fa-cart-shopping', 'bg-purple-50 dark:bg-purple-900/30', 'text-purple-600 dark:text-purple-400', '#a855f7', leisure, metas.lazer, 'rounded-[1rem] rounded-br-[2rem]')}
      ${criarCardMetaVisualNovo('Investimentos', 'fa-chart-column', 'bg-amber-50 dark:bg-amber-900/30', 'text-amber-500 dark:text-amber-400', '#f59e0b', invest, metas.invest, 'rounded-[1rem] rounded-bl-[2rem]')}
    `;
  }

  const currentTxMes = transactions.filter(t => t.month === activeMonth);
  renderTransactionsList();
  renderInvestments(currentTxMes);
  
  const tabGraficos = document.getElementById('tab-graficos');
  if (tabGraficos && !tabGraficos.classList.contains('hidden')) {
    renderEvolutionChart();
    renderCharts(fixed, general, leisure, invest);
    renderSubCategoryChart(currentTxMes);
  }

  if (currentControleTxId) renderControleAlimentacao();
}

// Mostra (ou esconde) a faixa vermelha de meta estourada no
// painel e, quando um lançamento acabou de estourar uma meta,
// avisa com um toast. `estouradas` é a lista de
// { titulo, excesso } do mês ativo.
function atualizarAlertaMetas(estouradas) {
  const estouradasAgora = new Set(estouradas.map(e => e.titulo));
  if (avisarEstouroMeta) {
    estouradas.forEach(e => {
      if (!metasEstouradasAntes.has(e.titulo)) {
        const msg = showBigBalance
          ? `Atenção: ${e.titulo} passou da meta em R$ ${e.excesso.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}!`
          : `Atenção: ${e.titulo} passou da meta!`;
        showToast(msg, "error");
      }
    });
  }
  avisarEstouroMeta = false;
  metasEstouradasAntes = estouradasAgora;

  const banner = document.getElementById('alertaMetas');
  if (!banner) return;
  if (estouradas.length === 0) {
    banner.classList.add('hidden');
    return;
  }
  const texto = document.getElementById('alertaMetasTexto');
  if (texto) {
    texto.innerText = showBigBalance
      ? estouradas.map(e => `${e.titulo} passou R$ ${e.excesso.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} da meta`).join(' • ')
      : estouradas.map(e => e.titulo).join(' • ') + ' passou da meta';
  }
  banner.classList.remove('hidden');
}

function formatarValorTooltip(valor) {
  if (!showBigBalance) return '•••••';
  return `R$ ${Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function renderEvolutionChart() {
  const ctxEvo = document.getElementById('evolutionBarChart');
  if (!ctxEvo) return;

  const [nomeMesAtual, anoAtualStr] = activeMonth.split(' ');
  const idxAtual = mesesNomes.indexOf(nomeMesAtual);
  const anoAtual = parseInt(anoAtualStr, 10);

  const labels = [];
  const dadosEntradas = [];
  const dadosSaidas = [];

  for (let i = 5; i >= 0; i--) {
    let mIdx = idxAtual - i;
    let y = anoAtual;
    while (mIdx < 0) {
      mIdx += 12;
      y -= 1;
    }
    const mesStr = `${mesesNomes[mIdx]} ${y}`;
    labels.push(mesesNomes[mIdx].substring(0, 3));

    const txsMes = transactions.filter(t => t.month === mesStr && t.confirmado === true);
    const inc = txsMes.filter(t => t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra').reduce((s, t) => s + t.amount, 0);
    const exp = txsMes.filter(t => t.type === 'EXPENSE' && t.cat !== 'Salário' && t.cat !== 'Renda Extra').reduce((s, t) => s + t.amount, 0);

    dadosEntradas.push(inc);
    dadosSaidas.push(exp);
  }

  if (evolutionBarChartInstance) evolutionBarChartInstance.destroy();

  evolutionBarChartInstance = new Chart(ctxEvo, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'Entradas',
          data: dadosEntradas,
          backgroundColor: '#10b981',
          borderRadius: 4
        },
        {
          label: 'Saídas',
          data: dadosSaidas,
          backgroundColor: '#f43f5e',
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: { boxWidth: 8, font: { size: 10, weight: 'bold' }, usePointStyle: true }
        },
        tooltip: {
          enabled: true,
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: function(context) {
              return ` ${context.dataset.label}: ${formatarValorTooltip(context.parsed.y)}`;
            }
          }
        }
      },
      scales: {
        y: { display: false, beginAtZero: true },
        x: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10, weight: 'bold' } } }
      }
    }
  });
}

function renderCharts(fixed, general, leisure, invest) {
  const totalCategorias = fixed + general + leisure + invest;

  const ctxPie = document.getElementById('categoryPieChart');
  if (ctxPie) {
    if (categoryPieChartInstance) categoryPieChartInstance.destroy();
    categoryPieChartInstance = new Chart(ctxPie, {
      type: 'doughnut',
      data: {
        labels: ['Gastos Fixos', 'Gastos Gerais', 'Lazer', 'Investimentos'],
        datasets: [{
          data: [fixed, general, leisure, invest],
          backgroundColor: ['#2563eb', '#10b981', '#a855f7', '#f59e0b'],
          borderWidth: 0,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: { 
          legend: { 
            position: 'right', 
            labels: { boxWidth: 10, font: { size: 11, family: "'Plus Jakarta Sans', sans-serif", weight: 'bold' }, padding: 14, usePointStyle: true, pointStyle: 'circle' } 
          },
          tooltip: {
            enabled: true,
            backgroundColor: 'rgba(15, 23, 42, 0.95)',
            titleFont: { size: 11, family: "'Plus Jakarta Sans', sans-serif", weight: 'bold' },
            bodyFont: { size: 12, family: "'Plus Jakarta Sans', sans-serif", weight: '800' },
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label: function(context) {
                const valor = context.parsed || 0;
                const perc = totalCategorias > 0 ? ((valor / totalCategorias) * 100).toFixed(1) : '0.0';
                return ` ${formatarValorTooltip(valor)} (${showBigBalance ? perc + '%' : '••%'})`;
              }
            }
          }
        }
      }
    });
  }
}

function renderSubCategoryChart(currentTx) {
  const ctxSubBar = document.getElementById('subCategoryBarChart');
  if (!ctxSubBar) return;

  const despesasComSubCat = currentTx.filter(t => t.type === 'EXPENSE' && t.confirmado === true && subcategoriasDisponiveis.includes(t.subCat));

  const totaisPorSubCat = {};
  subcategoriasDisponiveis.forEach(sub => {
    totaisPorSubCat[sub] = 0;
  });

  despesasComSubCat.forEach(t => {
    if (totaisPorSubCat[t.subCat] !== undefined) {
      totaisPorSubCat[t.subCat] += t.amount;
    }
  });

  const labels = Object.keys(totaisPorSubCat);
  const dados = Object.values(totaisPorSubCat);

  if (subCategoryBarChartInstance) subCategoryBarChartInstance.destroy();

  subCategoryBarChartInstance = new Chart(ctxSubBar, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Gasto',
        data: dados,
        backgroundColor: '#2563eb',
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { display: false },
        tooltip: {
          enabled: true,
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          padding: 10,
          cornerRadius: 10,
          displayColors: false,
          callbacks: {
            label: function(context) {
              return formatarValorTooltip(context.parsed.x);
            }
          }
        }
      },
      scales: {
        x: { display: false, beginAtZero: true },
        y: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10, weight: 'bold' } } }
      }
    }
  });
}

// ==========================================
// EXTRATO E INVESTIMENTOS
// ==========================================

// Filtros do extrato: cada grupo guarda os valores escolhidos
// (grupo vazio = sem filtro nesse grupo). Todos os grupos
// permitem escolher mais de um valor ao mesmo tempo.
const filtrosSelecionados = {
  categoria: new Set(),  // 'Gastos Fixos' | 'Gastos Gerais' | 'Lazer' | 'Investimentos'
  tipo: new Set(),       // 'INCOME' (entradas) | 'EXPENSE' (saídas)
  status: new Set(),     // 'pending' | 'confirmed'
  membro: new Set(),     // e-mails dos membros
  pagamento: new Set()   // 'PIX', 'Cartão: Nome', 'Cartão de Crédito', 'Outros', ...
};

function pintarChip(el, ativo) {
  el.classList.toggle('bg-emerald-600', ativo);
  el.classList.toggle('dark:bg-emerald-600', ativo);
  el.classList.toggle('text-white', ativo);
  el.classList.toggle('dark:text-white', ativo);
  el.classList.toggle('border-emerald-600', ativo);
  el.classList.toggle('dark:border-emerald-600', ativo);
  el.classList.toggle('bg-white', !ativo);
  el.classList.toggle('dark:bg-slate-800', !ativo);
  el.classList.toggle('text-slate-700', !ativo);
  el.classList.toggle('dark:text-slate-200', !ativo);
  el.classList.toggle('border-slate-200', !ativo);
  el.classList.toggle('dark:border-slate-700', !ativo);
}

// Mostra no botão "Filtros" quantos filtros estão ativos.
function atualizarContadorFiltros() {
  const badge = document.getElementById('filtroAtivoCount');
  if (!badge) return;
  const total = Object.values(filtrosSelecionados).reduce((s, set) => s + set.size, 0) +
    document.querySelectorAll('.subcat-filter-checkbox:checked').length;
  badge.innerText = total;
  badge.classList.toggle('hidden', total === 0);
}

function toggleFiltroChip(grupo, valor, el) {
  const set = filtrosSelecionados[grupo];
  if (!set) return;
  if (set.has(valor)) set.delete(valor); else set.add(valor);
  pintarChip(el, set.has(valor));
  renderTransactionsList();
}

// Deixa os botões dos filtros a mostrar o que está escolhido
// (usado quando o filtro muda sem tocar no botão, ex.: ao
// clicar num cartão de meta).
function atualizarVisualChips() {
  document.querySelectorAll('[data-filtro-grupo]').forEach(el => {
    const grupo = el.dataset.filtroGrupo;
    const valor = el.dataset.filtroValor;
    pintarChip(el, filtrosSelecionados[grupo] ? filtrosSelecionados[grupo].has(valor) : false);
  });
}

function limparFiltros() {
  Object.values(filtrosSelecionados).forEach(s => s.clear());
  const busca = document.getElementById('searchExpense');
  if (busca) busca.value = '';
  document.querySelectorAll('.subcat-filter-checkbox').forEach(cb => { cb.checked = false; });
  atualizarVisualChips();
  renderTransactionsList();
}

// Clicar num cartão de meta abre o extrato já filtrado só com
// os lançamentos dessa categoria.
function filtrarPorCategoria(categoria) {
  limparFiltros();
  filtrosSelecionados.categoria.add(categoria);
  atualizarVisualChips();
  switchTab('extrato');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderTransactionsList() {
  const container = document.getElementById('txListContainer');
  if (!container) return;

  atualizarContadorFiltros();

  const transacoesDoMesAtivo = transactions.filter(t => t.month === activeMonth);

  const search = (document.getElementById('searchExpense')?.value || '').toLowerCase();

  const checkboxesSubCat = document.querySelectorAll('.subcat-filter-checkbox');
  const subCatsSelecionadas = Array.from(checkboxesSubCat).filter(cb => cb.checked).map(cb => cb.value);

  container.innerHTML = '';

  const filtered = transacoesDoMesAtivo.filter(t => {
    const descStr = (t.desc || '').toLowerCase();
    const catStr = (t.cat || '').toLowerCase();
    const subCatStr = (t.subCat || '').toLowerCase();

    const matchSearch = descStr.includes(search) || catStr.includes(search) || subCatStr.includes(search);

    const ehEntrada = t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra';

    let matchStatus = true;
    if (filtrosSelecionados.status.size > 0) {
      matchStatus = (filtrosSelecionados.status.has('pending') && t.confirmado !== true) ||
        (filtrosSelecionados.status.has('confirmed') && t.confirmado === true);
    }

    const matchMembro = filtrosSelecionados.membro.size === 0 || (t.confirmado === true && filtrosSelecionados.membro.has(t.userEmail));
    const matchCat = filtrosSelecionados.categoria.size === 0 || filtrosSelecionados.categoria.has(t.cat);
    const matchSubCat = subCatsSelecionadas.length === 0 || subCatsSelecionadas.includes(t.subCat);
    const matchTipo = filtrosSelecionados.tipo.size === 0 ||
      (filtrosSelecionados.tipo.has('INCOME') && ehEntrada) ||
      (filtrosSelecionados.tipo.has('EXPENSE') && !ehEntrada);

    let matchPayment = true;
    if (filtrosSelecionados.pagamento.size > 0) {
      matchPayment = Array.from(filtrosSelecionados.pagamento).some(v =>
        v === 'Cartão de Crédito' ? isMetodoCartao(t.paymentMethod || '') : t.paymentMethod === v
      );
    }

    return matchSearch && matchStatus && matchMembro && matchCat && matchSubCat && matchPayment && matchTipo;
  });

  const btnConfirmAllContainer = document.getElementById('btnConfirmAllContainer');
  const countPendentesBtn = document.getElementById('countPendentesBtn');
  if (btnConfirmAllContainer) {
    if (filtrosSelecionados.status.has('pending') && filtered.length > 0) {
      if (countPendentesBtn) countPendentesBtn.innerText = filtered.length;
      btnConfirmAllContainer.classList.remove('hidden');
    } else {
      btnConfirmAllContainer.classList.add('hidden');
    }
  }

  filtered.sort((a, b) => {
    const timeA = a.createdAt ? (a.createdAt.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime()) : 0;
    const timeB = b.createdAt ? (b.createdAt.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime()) : 0;
    if (timeA !== timeB) {
      return timeB - timeA;
    }
    return new Date(b.date) - new Date(a.date);
  });

  const filterTotalBox = document.getElementById('filterTotalBox');
  const filterTotalValue = document.getElementById('filterTotalValue');
  const isAlgumFiltroAtivo = search !== '' || Object.values(filtrosSelecionados).some(s => s.size > 0) || subCatsSelecionadas.length > 0;
  
  if (isAlgumFiltroAtivo) {
    const somaFiltro = filtered.reduce((acc, t) => {
      const ehEntrada = t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra';
      return ehEntrada ? acc + t.amount : acc - t.amount;
    }, 0);

    if (filterTotalValue) {
      filterTotalValue.innerText = showBigBalance ? `R$ ${somaFiltro.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
    }
    if (filterTotalBox) filterTotalBox.classList.remove('hidden');
  } else {
    if (filterTotalBox) filterTotalBox.classList.add('hidden');
  }

  if (filtered.length === 0) {
    container.innerHTML = `<div class="p-6 text-center text-sm font-bold text-slate-400 bg-white dark:bg-slate-900 rounded-[1.5rem] shadow-sm">Nenhuma movimentação encontrada neste filtro.</div>`;
    return;
  }

  filtered.forEach(t => {
    const isIncome = t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra';
    const confirmado = t.confirmado === true;
    const autorNome = (confirmado && t.userEmail) ? t.userEmail.split('@')[0] : '';
    const labelPagamento = (t.paymentMethod || '').replace('Cartão: ', '💳 ');
    
    const catBadge = t.cat ? `<span class="text-[9px] bg-blue-50 dark:bg-slate-800 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">${t.cat}</span>` : '';
    const subCatBadge = t.subCat ? `<span class="text-[9px] bg-purple-50 dark:bg-slate-800 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full font-bold">${t.subCat}</span>` : '';
    const paymentBadge = labelPagamento ? `<span class="text-[9px] bg-amber-50 dark:bg-slate-800 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-bold">${labelPagamento}</span>` : '';
    const userBadge = autorNome
      ? `<span class="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full font-semibold"><i class="fa-solid fa-user text-[8px] mr-1"></i>${autorNome}</span>`
      : '';
    const offlineBadge = t.isOffline
      ? `<span class="text-[9px] bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-extrabold"><i class="fa-solid fa-cloud-arrow-up text-[8px] mr-1"></i>Offline</span>`
      : '';

    // Bloquinho de anotações: abre em qualquer gasto (não só
    // Alimentação/Bradesco). Quem já tem anotações fica destacado
    // e mostra quantas são e quanto ainda resta do valor.
    const subGastos = Array.isArray(t.subGastos) ? t.subGastos : [];
    const qtdAnotacoes = subGastos.length;
    const totalSubGastos = subGastos.reduce((s, g) => s + (Number(g.amount) || 0), 0);
    const restanteAnot = Number(t.amount) - totalSubGastos;
    const txtRestanteAnot = showBigBalance ? `R$ ${restanteAnot.toFixed(2).replace('.', ',')}` : '•••••';
    const anotacoesBtn = !isIncome ? `
      <button onclick="openControleAlimentacaoModal('${t.id}')" title="Anotações" class="mt-2 inline-flex items-center gap-1.5 text-[10px] font-extrabold px-2.5 py-1 rounded-lg transition ${qtdAnotacoes > 0 ? 'bg-amber-100 hover:bg-amber-200 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}">
        <i class="fa-solid fa-note-sticky text-[9px]"></i>
        <span>${qtdAnotacoes > 0 ? `Anotações (${qtdAnotacoes}) • Resta: ${txtRestanteAnot}` : 'Anotações'}</span>
      </button>
    ` : '';

    const valorExibicao = showBigBalance ? `${isIncome ? '+' : '-'} R$ ${Number(t.amount).toFixed(2).replace('.', ',')}` : '•••••';

    container.innerHTML += `
      <div class="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-[1.5rem] shadow-[0_4px_12px_rgba(0,0,0,0.03)] dark:border dark:border-slate-800">
        <div class="space-y-1.5 pr-2 overflow-hidden w-full">
          <div class="text-sm font-extrabold text-slate-900 dark:text-white truncate">${t.desc}</div>
          
          <div class="flex flex-wrap items-center gap-1.5">
            ${catBadge}
            ${subCatBadge}
            ${paymentBadge}
            ${userBadge}
            ${offlineBadge}
          </div>

          <div class="text-[10px] text-slate-500 flex items-center gap-2 pt-1">
            <span class="font-bold"><i class="fa-regular fa-calendar mr-1"></i>${t.date.split('-').reverse().join('/')}</span>
            <button onclick="toggleConfirmTransaction('${t.id}')" class="text-[9px] font-extrabold px-2 py-0.5 rounded-md transition ${
              confirmado 
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' 
                : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 animate-pulse'
            }">
              ${confirmado ? '✓ Registado' : '⏳ Pendente'}
            </button>
          </div>
          ${anotacoesBtn}
        </div>

        <div class="flex flex-col items-end pl-2 shrink-0">
          <span class="text-sm sm:text-base font-black whitespace-nowrap ${isIncome ? 'text-brand-green' : 'text-rose-500 dark:text-rose-400'}">
            ${valorExibicao}
          </span>
          <div class="flex items-center gap-3 mt-2">
            <button onclick="openEditTransaction('${t.id}')" class="text-slate-400 hover:text-blue-600 p-1 transition" title="Editar">
              <i class="fa-solid fa-pen-to-square text-sm"></i>
            </button>
            <button onclick="deleteTransaction('${t.id}')" class="text-slate-400 hover:text-rose-600 p-1 transition" title="Excluir">
              <i class="fa-solid fa-trash-can text-sm"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  });
}

function renderInvestments(currentTx) {
  const investConfirmadosMes = currentTx.filter(t => t.cat === 'Investimentos' && t.confirmado === true);
  const totalMes = investConfirmadosMes.reduce((s, t) => s + t.amount, 0);

  const monthInvestEl = document.getElementById('monthInvestTotalHeader');
  if (monthInvestEl) {
    monthInvestEl.innerText = showBigBalance ? `R$ ${totalMes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
  }

  const anoAtualSelecionado = activeMonth.split(' ')[1] || '2026';
  const totalYearInvested = transactions
    .filter(t => t.cat === 'Investimentos' && t.type === 'EXPENSE' && t.confirmado === true && (t.month.includes(anoAtualSelecionado) || (t.date && t.date.startsWith(anoAtualSelecionado))))
    .reduce((sum, t) => sum + t.amount, 0);

  const yearHeader = document.getElementById('yearInvestTotalHeader');
  if (yearHeader) {
    yearHeader.innerText = showBigBalance ? `R$ ${totalYearInvested.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
  }

  const investList = document.getElementById('monthInvestmentsList');
  if (!investList) return;

  const invests = currentTx.filter(t => t.cat === 'Investimentos');

  // Bloquinho de anotações (mesmo dos gastos do extrato).
  const anotacoesBtnInvest = (t) => {
    const subGastos = Array.isArray(t.subGastos) ? t.subGastos : [];
    const qtdAnotacoes = subGastos.length;
    const totalSubGastos = subGastos.reduce((s, g) => s + (Number(g.amount) || 0), 0);
    const restanteAnot = Number(t.amount) - totalSubGastos;
    const txtRestanteAnot = showBigBalance ? `R$ ${restanteAnot.toFixed(2).replace('.', ',')}` : '•••••';
    return `
      <button onclick="openControleAlimentacaoModal('${t.id}')" title="Anotações" class="mt-2 inline-flex items-center gap-1.5 text-[10px] font-extrabold px-2.5 py-1 rounded-lg transition ${qtdAnotacoes > 0 ? 'bg-amber-100 hover:bg-amber-200 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}">
        <i class="fa-solid fa-note-sticky text-[9px]"></i>
        <span>${qtdAnotacoes > 0 ? `Anotações (${qtdAnotacoes}) • Resta: ${txtRestanteAnot}` : 'Anotações'}</span>
      </button>
    `;
  };
  invests.sort((a, b) => {
    const timeA = a.createdAt ? (a.createdAt.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime()) : 0;
    const timeB = b.createdAt ? (b.createdAt.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime()) : 0;
    if (timeA !== timeB) return timeB - timeA;
    return new Date(b.date) - new Date(a.date);
  });

  if (invests.length === 0) {
    investList.innerHTML = `<div class="p-6 text-center text-sm font-bold text-slate-400 bg-white dark:bg-slate-900 rounded-[1.5rem] shadow-sm">Nenhum aporte registrado neste mês.</div>`;
    return;
  }

  investList.innerHTML = '';
  invests.forEach(t => {
    const confirmado = t.confirmado === true;
    const valorExibicao = showBigBalance ? `R$ ${Number(t.amount).toFixed(2).replace('.', ',')}` : '•••••';
    const offlineBadge = t.isOffline
      ? `<span class="text-[9px] bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full font-extrabold"><i class="fa-solid fa-cloud-arrow-up text-[8px] mr-1"></i>Offline</span>`
      : '';

    investList.innerHTML += `
      <div class="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-[1.5rem] shadow-[0_4px_12px_rgba(0,0,0,0.03)] dark:border dark:border-slate-800">
        <div class="space-y-1.5 pr-2 overflow-hidden w-full">
          <div class="text-sm font-extrabold text-slate-900 dark:text-white">${t.desc}</div>
          <div class="text-[10px] text-slate-500 flex flex-wrap items-center gap-2 mt-1">
            <span class="font-bold"><i class="fa-regular fa-calendar mr-1"></i>${t.date.split('-').reverse().join('/')}</span>
            <button onclick="toggleConfirmTransaction('${t.id}')" class="text-[9px] font-extrabold px-2 py-0.5 rounded-md transition ${
              confirmado ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
            }">
              ${confirmado ? '✓ Registado' : '⏳ Pendente'}
            </button>
            ${offlineBadge}
          </div>
          ${anotacoesBtnInvest(t)}
        </div>

        <div class="flex flex-col items-end pl-2 shrink-0">
          <span class="text-sm sm:text-base font-black text-rose-600 dark:text-rose-400 whitespace-nowrap">
            ${valorExibicao}
          </span>
          <div class="flex items-center gap-3 mt-2">
            <button onclick="openEditTransaction('${t.id}')" class="text-slate-400 hover:text-blue-600 p-1 transition" title="Editar">
              <i class="fa-solid fa-pen-to-square text-sm"></i>
            </button>
            <button onclick="deleteTransaction('${t.id}')" class="text-slate-400 hover:text-rose-600 p-1 transition" title="Excluir">
              <i class="fa-solid fa-trash-can text-sm"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  });
}

function exportarParaExcel() {
  const currentTx = transactions.filter(t => t.month === activeMonth);
  if (currentTx.length === 0) {
    showToast("Não existem lançamentos neste mês.", "info");
    return;
  }

  let csvContent = "\uFEFFData;Descrição;Tipo;Categoria;Subcategoria;Forma Pagamento;Valor (R$);Estado;Membro\n";

  currentTx.forEach(t => {
    const tipoFormatado = (t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra') ? 'Entrada' : 'Saída';
    const valorFormatado = Number(t.amount).toFixed(2).replace('.', ',');
    const statusFormatado = t.confirmado ? 'Registado' : 'Pendente';
    const membro = (t.confirmado && t.userEmail) ? t.userEmail.split('@')[0] : '';
    const descLimpa = `"${(t.desc || '').replace(/"/g, '""')}"`;
    const cat = `"${t.cat || ''}"`;
    const subCat = `"${t.subCat || ''}"`;
    const pagamento = `"${t.paymentMethod || ''}"`;

    csvContent += `${t.date};${descLimpa};${tipoFormatado};${cat};${subCat};${pagamento};${valorFormatado};${statusFormatado};${membro}\n`;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `NossoBolso_${activeMonth.replace(' ', '_')}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showToast("Planilha CSV gerada!");
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('nossoBolsoDarkMode', isDark ? 'enabled' : 'disabled');
  atualizarIconeDarkMode(isDark);
}

function atualizarIconeDarkMode(isDark) {
  const icon = document.getElementById('darkModeIcon');
  if (icon) {
    icon.className = isDark ? 'fa-solid fa-sun text-sm text-amber-400' : 'fa-solid fa-moon text-sm text-white';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  atualizarStatusConexao();
  const darkModePref = localStorage.getItem('nossoBolsoDarkMode');
  if (darkModePref === 'enabled') {
    document.documentElement.classList.add('dark');
    atualizarIconeDarkMode(true);
  }
});

function copyWorkspaceCountCode() { 
  navigator.clipboard.writeText(currentWorkspace.code).then(() => showToast(`Código ${currentWorkspace.code} copiado!`)); 
}

function logout() {
  localStorage.removeItem('nossoBolsoSession');
  auth.signOut().then(() => window.location.replace('index.html'));
}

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
