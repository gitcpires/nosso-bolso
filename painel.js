// Painel: resumo, metas, gráficos, extrato, filtros e investimentos.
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

  const contaMetas = calcularMetasDoMes();

  const criarCardMetaVisualNovo = (titulo, icone, corBgIcon, corTextoIcon, corBarra, gasto, chaveMeta, extraClass = 'rounded-[1rem]') => {
    const metaEmReais = contaMetas.metasReais[chaveMeta];
    const pctMeta = contaMetas.pctEfetiva[chaveMeta];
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
          <span class="ml-auto text-[13px] font-black text-slate-800 dark:text-slate-100">${Number(pctMeta.toFixed(1))}%</span>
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
    { titulo: 'Gastos Fixos', gasto: fixed, chave: 'fixos' },
    { titulo: 'Gastos Gerais', gasto: general, chave: 'gerais' },
    { titulo: 'Lazer', gasto: leisure, chave: 'lazer' },
    { titulo: 'Investimentos', gasto: invest, chave: 'invest' }
  ];
  const metasEstouradas = categoriasMetas
    .map(c => ({ titulo: c.titulo, excesso: Math.round((c.gasto - contaMetas.metasReais[c.chave]) * 100) / 100, metaEmReais: contaMetas.metasReais[c.chave] }))
    .filter(c => c.metaEmReais > 0 && c.excesso > 0);
  atualizarAlertaMetas(metasEstouradas);

  const containerCat = document.getElementById('cardsCategoryContainer');
  if (containerCat) {
    containerCat.innerHTML = `
      ${criarCardMetaVisualNovo('Gastos Fixos', 'fa-bullseye', 'bg-blue-50 dark:bg-blue-900/30', 'text-blue-600 dark:text-blue-400', '#2563eb', fixed, 'fixos')}
      ${criarCardMetaVisualNovo('Gastos Gerais', 'fa-star', 'bg-amber-50 dark:bg-amber-900/30', 'text-amber-500 dark:text-amber-400', '#10b981', general, 'gerais')}
      ${criarCardMetaVisualNovo('Lazer', 'fa-cart-shopping', 'bg-purple-50 dark:bg-purple-900/30', 'text-purple-600 dark:text-purple-400', '#a855f7', leisure, 'lazer', 'rounded-[1rem] rounded-br-[2rem]')}
      ${criarCardMetaVisualNovo('Investimentos', 'fa-chart-column', 'bg-amber-50 dark:bg-amber-900/30', 'text-amber-500 dark:text-amber-400', '#f59e0b', invest, 'invest', 'rounded-[1rem] rounded-bl-[2rem]')}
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

  // Saldo até a meta: quando o extrato está filtrado por uma
  // única categoria com meta (ex.: clicou no cartão da categoria),
  // mostra quanto ainda falta para a meta do mês. Usa a mesma
  // conta do cartão (calcularMetasDoMes, incluindo entrada
  // direta para a meta).
  const saldoMetaBox = document.getElementById('saldoMetaBox');
  const saldoMetaLabel = document.getElementById('saldoMetaLabel');
  const saldoMetaValue = document.getElementById('saldoMetaValue');
  const esconderSaldoMeta = () => {
    if (!saldoMetaBox) return;
    saldoMetaBox.classList.add('hidden');
    saldoMetaBox.classList.remove('flex');
  };
  if (!saldoMetaBox || !saldoMetaLabel || !saldoMetaValue) {
    esconderSaldoMeta();
  } else if (filtrosSelecionados.categoria.size === 1) {
    const categoriaUnica = Array.from(filtrosSelecionados.categoria)[0];
    const chavePorCategoria = { 'Gastos Fixos': 'fixos', 'Gastos Gerais': 'gerais', 'Lazer': 'lazer', 'Investimentos': 'invest' };
    const chaveMeta = chavePorCategoria[categoriaUnica];
    if (chaveMeta === undefined) {
      esconderSaldoMeta();
    } else {
      const confirmadasMes = transacoesDoMesAtivo.filter(t => t.confirmado === true);
      const contaMetas = calcularMetasDoMes();
      const income = contaMetas.incomeTotal;
      const metaEmReais = contaMetas.metasReais[chaveMeta];
      const gasto = confirmadasMes.filter(t => t.cat === categoriaUnica).reduce((s, t) => s + t.amount, 0);
      // Compara em centavos, igual ao cartão: só passa da meta
      // quando ultrapassa de verdade, nem que seja 1 centavo.
      const restante = Math.round((metaEmReais - gasto) * 100) / 100;
      if (income <= 0 || metaEmReais <= 0) {
        esconderSaldoMeta();
      } else if (restante > 0) {
        saldoMetaLabel.innerText = 'Ainda falta para a meta:';
        saldoMetaLabel.className = 'text-xs font-extrabold text-emerald-900 dark:text-emerald-300 uppercase';
        saldoMetaValue.innerText = showBigBalance ? `R$ ${restante.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
        saldoMetaValue.className = 'text-sm font-black text-emerald-700 dark:text-emerald-400';
        saldoMetaBox.classList.remove('hidden');
        saldoMetaBox.classList.add('flex');
      } else if (restante === 0) {
        saldoMetaLabel.innerText = 'Meta atingida neste mês';
        saldoMetaLabel.className = 'text-xs font-extrabold text-emerald-900 dark:text-emerald-300 uppercase';
        saldoMetaValue.innerText = showBigBalance ? 'R$ 0,00' : '•••••';
        saldoMetaValue.className = 'text-sm font-black text-emerald-700 dark:text-emerald-400';
        saldoMetaBox.classList.remove('hidden');
        saldoMetaBox.classList.add('flex');
      } else {
        saldoMetaLabel.innerText = 'Passou da meta:';
        saldoMetaLabel.className = 'text-xs font-extrabold text-rose-700 dark:text-rose-400 uppercase';
        saldoMetaValue.innerText = showBigBalance ? `R$ ${(-restante).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '•••••';
        saldoMetaValue.className = 'text-sm font-black text-rose-600 dark:text-rose-400';
        saldoMetaBox.classList.remove('hidden');
        saldoMetaBox.classList.add('flex');
      }
    }
  } else {
    esconderSaldoMeta();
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
    const destinoBadge = (isIncome && NOMES_METAS[t.destinoMeta]) ? `<span class="text-[9px] bg-emerald-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold">🎯 Direto: ${NOMES_METAS[t.destinoMeta]}</span>` : '';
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
            ${destinoBadge}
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

