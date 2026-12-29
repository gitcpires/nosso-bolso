// Grupo: cartões, metas, código de convite, entrada no grupo, aprovações e início de sessão.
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

// Conta das metas do mês. Entrada comum (sem destinoMeta) é
// repartida nas porcentagens guardadas. Entrada marcada como
// direta (destinoMeta: fixos/gerais/lazer/invest) entra inteira
// só naquela meta: as outras metas ficam com o mesmo valor em
// reais e só a porcentagem que cada uma representa do total de
// entradas do mês é recalculada (pctEfetiva).
const CHAVES_METAS = ['fixos', 'gerais', 'lazer', 'invest'];
const NOMES_METAS = { fixos: 'Gastos Fixos', gerais: 'Gastos Gerais', lazer: 'Lazer', invest: 'Investimentos' };

function ehEntradaTx(t) {
  return t.type === 'INCOME' || t.cat === 'Salário' || t.cat === 'Renda Extra';
}

function calcularMetasDoMes(mes) {
  const metas = getMetasAtuais();
  const confirmadas = transactions.filter(t => t.month === (mes || activeMonth) && t.confirmado === true && ehEntradaTx(t));
  const diretos = { fixos: 0, gerais: 0, lazer: 0, invest: 0 };
  let incomeTotal = 0;
  let incomeRepartir = 0;
  confirmadas.forEach(t => {
    incomeTotal += t.amount;
    if (CHAVES_METAS.includes(t.destinoMeta)) {
      diretos[t.destinoMeta] += t.amount;
    } else {
      incomeRepartir += t.amount;
    }
  });
  const metasReais = {};
  const pctEfetiva = {};
  CHAVES_METAS.forEach(k => {
    metasReais[k] = incomeRepartir * ((metas[k] || 0) / 100) + diretos[k];
    pctEfetiva[k] = incomeTotal > 0 ? (metasReais[k] / incomeTotal) * 100 : (metas[k] || 0);
  });
  const totalDireto = CHAVES_METAS.reduce((s, k) => s + diretos[k], 0);
  return { metas, incomeTotal, incomeRepartir, diretos, totalDireto, metasReais, pctEfetiva };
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
  const conta = calcularMetasDoMes();
  const metas = conta.metas;

  ['Fixos', 'Gerais', 'Lazer', 'Invest'].forEach(catKey => {
    const keyLower = catKey.toLowerCase();
    const pct = metas[keyLower] || 0;
    const valorDinheiro = conta.metasReais[keyLower];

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
        subEl.innerText = `= ${conta.pctEfetiva[keyLower].toFixed(1)}% do total`;
      }
    }
  });

  const infoDireto = document.getElementById('metaDiretoInfo');
  if (infoDireto) {
    if (conta.totalDireto > 0) {
      const partes = CHAVES_METAS.filter(k => conta.diretos[k] > 0)
        .map(k => `R$ ${conta.diretos[k].toFixed(2)} direto para ${NOMES_METAS[k]}`);
      infoDireto.innerText = `Neste mês: ${partes.join(' · ')}. Esse valor já está dentro da meta indicada e não é repartido nas outras.`;
      infoDireto.classList.remove('hidden');
    } else {
      infoDireto.classList.add('hidden');
    }
  }

  const errEl = document.getElementById('metaConfigErrorMsg');
  if (errEl) errEl.classList.add('hidden');
}

function calcularConversaoMetas(catKey) {
  const conta = calcularMetasDoMes();
  const baseRepartir = conta.incomeRepartir;
  const baseTotal = conta.incomeTotal > 0 ? conta.incomeTotal : 1;

  const inputEl = document.getElementById(`cfgMeta${catKey.charAt(0).toUpperCase() + catKey.slice(1)}`);
  const subEl = document.getElementById(`subMeta${catKey.charAt(0).toUpperCase() + catKey.slice(1)}`);
  if (!inputEl || !subEl) return;

  const val = parseFloat(inputEl.value) || 0;

  if (modoMetasAtual === 'perc') {
    const emDinheiro = baseRepartir * (val / 100) + (conta.diretos[catKey] || 0);
    subEl.innerText = `= R$ ${emDinheiro.toFixed(2)}`;
  } else {
    const emPerc = (val / baseTotal) * 100;
    subEl.innerText = `= ${emPerc.toFixed(1)}% do total`;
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
      const diferencaDinheiro = conta.incomeTotal - somaDinheiro;

      if (Math.abs(diferencaDinheiro) < 0.01) {
        spanRestante.innerHTML = `<span class="text-emerald-600 font-extrabold">✓ Total: R$ ${conta.incomeTotal.toFixed(2)}</span>`;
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
  const conta = calcularMetasDoMes();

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
    const valores = { fixos, gerais, lazer, invest };
    const somaDinheiro = fixos + gerais + lazer + invest;
    // O valor direto já está dentro da meta: a porcentagem
    // guardada é só sobre as entradas repartidas.
    const abaixoDoDireto = CHAVES_METAS.find(k => valores[k] < conta.diretos[k] - 0.005);
    if (abaixoDoDireto) {
      errorDiv.innerText = `A meta de ${NOMES_METAS[abaixoDoDireto]} não pode ficar abaixo dos R$ ${conta.diretos[abaixoDoDireto].toFixed(2)} que entraram direto para ela neste mês.`;
      errorDiv.classList.remove('hidden');
      return;
    }
    if (conta.incomeRepartir <= 0) {
      if (Math.abs(somaDinheiro - conta.incomeTotal) > 0.01) {
        errorDiv.innerText = `A soma das metas deve ser o total de entradas do mês: R$ ${conta.incomeTotal.toFixed(2)}.`;
        errorDiv.classList.remove('hidden');
        return;
      }
      // Só houve entrada direta: mantém as porcentagens guardadas.
      fixos = conta.metas.fixos; gerais = conta.metas.gerais;
      lazer = conta.metas.lazer; invest = conta.metas.invest;
      somaCalculada = 100;
    } else {
      somaCalculada = Math.round(((somaDinheiro - conta.totalDireto) / conta.incomeRepartir) * 10000) / 100;
      fixos = ((fixos - conta.diretos.fixos) / conta.incomeRepartir) * 100;
      gerais = ((gerais - conta.diretos.gerais) / conta.incomeRepartir) * 100;
      lazer = ((lazer - conta.diretos.lazer) / conta.incomeRepartir) * 100;
      invest = ((invest - conta.diretos.invest) / conta.incomeRepartir) * 100;
    }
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

