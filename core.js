// Núcleo: ligação ao Firebase, dados partilhados (estado) e ligação à internet.
// Carregado primeiro: os outros arquivos usam o que está aqui.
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

