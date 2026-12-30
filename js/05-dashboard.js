// ============================================================
// DASHBOARD
// ============================================================
function setDashAno(v){ ui.dashAno = v==='TODOS' ? v : Number(v); render(); }
function renderSeletorAnoDashboard(){
  const anos = [...new Set([...ANOS_FIXOS, new Date().getFullYear(), ...state.processos.map(anoDoProcesso), ...state.despesas.map(anoDaDespesa)])]
    .filter(a=>a!==SEM_ANO).sort((a,b)=>a-b);
  return `<div class="pill-tabs" style="margin:0;" role="group" aria-label="Ano do Dashboard">
    ${[...anos,'TODOS'].map(a=>`<button type="button" class="pill-tab ${ui.dashAno===a?'active':''}" style="font-family:inherit;" aria-pressed="${ui.dashAno===a}" onclick="setDashAno('${a}')">${a==='TODOS'?'Todos os anos':a}</button>`).join('')}
  </div>`;
}
function renderDashboard(){
  // Tudo no Dashboard respeita o ano escolhido, menos os saldos bancários (posição atual das contas).
  const todosAnos = ui.dashAno==='TODOS';
  const doAno = anoDe => r => todosAnos || anoDe(r)===ui.dashAno;
  const anoGraficos = todosAnos ? ui.fluxoAno : ui.dashAno;
  const processosAno = state.processos.filter(doAno(anoDoProcesso));
  const despesasAno = state.despesas.filter(doAno(anoDaDespesa));
  const contasPagarAno = state.contasPagar.filter(doAno(anoDaContaPagar));
  const processos = porEmpresa(processosAno);
  const resultado = calcResultado().filter(doAno(r=>r.ano)).filter(r => ui.empresaFiltro==='TODAS' || r.empresa===ui.empresaFiltro);

  if(!porEmpresa(state.processos).length){
    return `
    <div class="empty-state">
      <div class="big">—</div>
      <div style="font-size:15px;font-weight:600;color:#374151;margin-bottom:4px;">Ainda não há processos cadastrados</div>
      <div>Cadastre clientes e processos para ver o sistema em ação.</div>
    </div>`;
  }

  const receitaTotal = processos.reduce((s,p)=>{ const f=procValorFechCambioRS(p); return s+(f||0); },0);
  const recebido = receitaTotal;
  const aReceberUSD = processos.filter(p=>!p.statusRecebimento).reduce((s,p)=>0,0); // placeholder unused
  const aReceberUSDCalc = processos.reduce((s,p)=>{ const est = procAReceberEstUSD(p); return s + (est && p.moeda==='USD'? est : 0); },0);
  const lucroBruto = resultado.reduce((s,r)=>s+r.lucro,0);
  const fluxo = calcFluxoCaixa(anoGraficos);
  const saldoCaixa = fluxo.length? fluxo[fluxo.length-1].saldoFinal : 0;
  const consolidado = calcResultadoConsolidado(todosAnos ? null : ui.dashAno);
  const margemGeral = receitaTotal? lucroBruto/receitaTotal : 0;
  const emAberto = processos.filter(p=>p.statusRecebimento!=='Recebido Total').reduce((s,p)=>{ const f=procValorFechCambioRS(p); return s+(f||0); },0);
  const emAbertoCount = processos.filter(p=>p.statusRecebimento==='Pendente'||p.statusRecebimento==='Recebido Parcial').length;

  // agrupar por cliente
  const porCliente = {};
  resultado.forEach(r=>{
    if(!porCliente[r.cliente]) porCliente[r.cliente] = { cliente:r.cliente, proc:0, receita:0, recebido:0, aReceber:0, lucro:0 };
    const g = porCliente[r.cliente];
    g.proc++; g.receita+=r.receita; g.recebido+=r.recebido; g.aReceber+=r.aReceber; g.lucro+=r.lucro;
  });
  let clientesArr = Object.values(porCliente);
  if(ui.dashClienteFiltro!=='TODOS') clientesArr = clientesArr.filter(c=>c.cliente===ui.dashClienteFiltro);
  clientesArr.sort((a,b)=>b.receita-a.receita);

  const despesasPagas = porEmpresa(despesasAno).filter(d=>d.status==='Pago');
  const totalDespesasPagas = despesasPagas.reduce((s,d)=>s+(Number(d.valorPago)||0),0);
  const pagamentosPorMes = Array(12).fill(0);
  despesasPagas.forEach(d=>{
    if(!d.dataPagamento) return;
    const dt = parseDate(d.dataPagamento);
    if(!dt || dt.getFullYear()!==anoGraficos) return;
    pagamentosPorMes[dt.getMonth()] += Number(d.valorPago)||0;
  });

  setTimeout(()=>desenharGraficosDashboard(fluxo), 0);
  setTimeout(()=>desenharChartPagamentos(pagamentosPorMes, anoGraficos), 0);

  // ---------- Bloco NEXUS (US$) ----------
  const statusRecebido = ['Recebido Total','Recebido Parcial'];
  const statusAReceber = ['Pendente','Em Atraso','-','',null,undefined];
  const receitaTotalNexusUSD = processosAno.reduce((s,p)=>s+(Number(p.valorNexus)||0),0);
  const recebidoNexusUSD = processosAno.filter(p=>statusRecebido.includes(p.statusRecebimento)).reduce((s,p)=>s+(Number(p.valorNexus)||0),0);
  const aReceberNexusUSD = processosAno.filter(p=>statusAReceber.includes(p.statusRecebimento)).reduce((s,p)=>s+(Number(p.valorNexus)||0),0);
  const CC_RETIRADA = 'RETIRADA DE LUCRO';
  const retiradaLucroNexusUSD = despesasAno.filter(d=>d.empresa==='NEXUS' && d.centroCusto===CC_RETIRADA).reduce((s,d)=>s+(Number(d.valorPago)||0),0);
  // Lucro = Receita − despesas NEXUS, sem contar Retirada de Lucro (que é distribuição, não despesa operacional)
  const despesasNexusTodas = despesasAno.filter(d=>d.empresa==='NEXUS' && d.centroCusto!==CC_RETIRADA).reduce((s,d)=>s+(Number(d.valorPago)||0),0);
  const capNexusManualAberto = contasPagarAno.filter(c=>c.empresa==='NEXUS' && c.centroCusto!==CC_RETIRADA && !c.despesaId && !c.despAdmId && !c.dataPagamento).reduce((s,c)=>s+(Number(c.valor)||0),0);
  const totalDespesasNexusUSD = despesasNexusTodas + capNexusManualAberto;
  const lucroBrutoNexusUSD = receitaTotalNexusUSD - totalDespesasNexusUSD;
  const impostoPrevistoNexusUSD = Math.max(0, lucroBrutoNexusUSD) * 0.18;
  const contaHelmBank = state.contasBancarias.find(c=>c.empresa==='NEXUS' && /helm/i.test(c.nome));
  const contaBBAmericas = state.contasBancarias.find(c=>c.empresa==='NEXUS' && /bb\s*am/i.test(c.nome));

  // ---------- Detalhamento por cliente: NEXUS em US$; margem = consolidada (NEXUS + CHALLENGE) ----------
  const grupoPorProc = {}; calcResultadoGrupoPorProcesso().forEach(r=>{ grupoPorProc[r.numero]=r; });
  const mapaClientes = {};
  processosAno.forEach(p=>{
    const nome = clienteNome(p.clienteId);
    const g = mapaClientes[nome] || (mapaClientes[nome] = { cliente:nome, proc:0, receita:0, recebido:0, aReceber:0, despesas:0, consolNum:0, consolDen:0 });
    const v = Number(p.valorNexus)||0;
    g.proc++; g.receita += v;
    if(statusRecebido.includes(p.statusRecebimento)) g.recebido += v;
    if(statusAReceber.includes(p.statusRecebimento)) g.aReceber += v;
    g.despesas += state.despesas.filter(d=>d.processoNumero===p.numero && d.empresa==='NEXUS' && d.centroCusto!==CC_RETIRADA).reduce((x,d)=>x+(Number(d.valorPago)||0),0);
    const gr = grupoPorProc[p.numero];
    if(gr && gr.resultadoNexusUSD!==null && gr.valorNexus>0){ g.consolNum += gr.resultadoNexusUSD; g.consolDen += gr.valorNexus; }
  });
  const clientesNexus = Object.values(mapaClientes).map(g=>({ ...g, lucro: g.receita-g.despesas, margem: g.consolDen>0 ? g.consolNum/g.consolDen : null })).sort((a,b)=>b.receita-a.receita);
  const nomesClientes = [...new Set(state.processos.map(p=>clienteNome(p.clienteId)))].sort((a,b)=>a.localeCompare(b));
  const clientesNexusFiltrados = ui.dashClienteFiltro==='TODOS' ? clientesNexus : clientesNexus.filter(c=>c.cliente===ui.dashClienteFiltro);

  // ---------- Bloco CHALLENGE / Banco do Brasil (R$) ----------
  const receitaTotalChallengeRS = processosAno.reduce((s,p)=>{ const v=procValorFechCambioRS(p); return s+(v||0); },0);
  const aReceberSemCambioFechado = processosAno.filter(p=>!p.dataFechCambio).reduce((s,p)=>s+(Number(p.valorMoeda)||0),0);
  const despesasPagasChallengeRS = despesasAno.filter(d=>d.empresa==='CHALLENGE' && d.status==='Pago').reduce((s,d)=>s+(Number(d.valorPago)||0),0);
  const despesasAPagarChallengeRS =
    despesasAno.filter(d=>d.empresa==='CHALLENGE' && d.status!=='Pago').reduce((s,d)=>s+(Number(d.valorPago)||0),0) +
    contasPagarAno.filter(c=>c.empresa==='CHALLENGE' && !c.despesaId && !c.despAdmId && !c.dataPagamento).reduce((s,c)=>s+(Number(c.valor)||0),0);
  const lucroBrutoChallengeRS = receitaTotalChallengeRS - despesasPagasChallengeRS;
  const contaBancoDoBrasil = state.contasBancarias.find(c=>c.empresa==='CHALLENGE' && /banco do brasil/i.test(c.nome));

  return `
  <div class="kpi-compact">
  <div class="section-title" style="margin-top:0;gap:16px;flex-wrap:wrap;">NEXUS (US$) ${renderSeletorAnoDashboard()}</div>
  <div class="grid grid-4" style="margin-bottom:10px;">
    ${kpiCard('Receita Total', 'US$ '+fmtNum(receitaTotalNexusUSD), '', 'var(--accent)')}
    ${kpiCard('Recebido', 'US$ '+fmtNum(recebidoNexusUSD), 'Status Recebido Total/Parcial', 'var(--green)')}
    ${kpiCard('A Receber', 'US$ '+fmtNum(aReceberNexusUSD), 'Status Pendente/Em Atraso', 'var(--amber)')}
    ${kpiCard('Lucro', 'US$ '+fmtNum(lucroBrutoNexusUSD), 'Receita − despesas NEXUS (sem Retirada de Lucro)', 'var(--accent2)')}
  </div>
  <div class="grid grid-4" style="margin-bottom:18px;">
    ${kpiCard('Retirada de Lucro', 'US$ '+fmtNum(retiradaLucroNexusUSD), 'Despesas NEXUS — centro de custo Retirada de Lucro', 'var(--slate)')}
    ${kpiCard('Imposto Previsto', 'US$ '+fmtNum(impostoPrevistoNexusUSD), '18% sobre o Lucro', 'var(--amber)')}
    ${kpiCard('Saldo HELM BANK', contaHelmBank? 'US$ '+fmtNum(saldoContaBancaria(contaHelmBank)) : '—', contaHelmBank?'Saldo atual, não muda com o ano':'Cadastre a conta em Contas Bancárias', 'var(--green)')}
    ${kpiCard('Saldo BB Américas', contaBBAmericas? 'US$ '+fmtNum(saldoContaBancaria(contaBBAmericas)) : '—', contaBBAmericas?'Saldo atual, não muda com o ano':'Cadastre a conta em Contas Bancárias', 'var(--green)')}
  </div>

  <div class="section-title">CHALLENGE — Banco do Brasil (R$)</div>
  <div class="grid grid-4" style="margin-bottom:10px;">
    ${kpiCard('Receita Total', fmtMoney(receitaTotalChallengeRS), '', 'var(--accent)')}
    ${kpiCard('A Receber (câmbio ainda não fechado)', fmtNum(aReceberSemCambioFechado)+' (moeda original)', '', 'var(--amber)')}
    ${kpiCard('Despesas Pagas', fmtMoney(despesasPagasChallengeRS), '', 'var(--slate)')}
    ${kpiCard('Despesas a Pagar', fmtMoney(despesasAPagarChallengeRS), 'Despesas CH não pagas + contas a pagar manuais', 'var(--red, #dc2626)')}
  </div>
  <div class="grid grid-2" style="margin-bottom:18px;">
    ${kpiCard('Lucro Bruto', fmtMoney(lucroBrutoChallengeRS), '', 'var(--accent2)')}
    ${kpiCard('Saldo Banco do Brasil', contaBancoDoBrasil? fmtMoney(saldoContaBancaria(contaBancoDoBrasil)) : '—', contaBancoDoBrasil?'Saldo atual, não muda com o ano':'Cadastre a conta em Contas Bancárias', 'var(--green)')}
  </div>

  <div class="section-title">Detalhamento por Cliente (NEXUS — US$)</div>
  <div style="display:flex;gap:10px;margin-bottom:12px;">
    <select onchange="ui.dashClienteFiltro=this.value; render();" style="padding:7px 10px;border-radius:8px;border:1px solid #d1d5db;font-size:12.5px;">
      <option value="TODOS">Todos os clientes</option>
      ${nomesClientes.map(n=>`<option value="${esc(n)}" ${ui.dashClienteFiltro===n?'selected':''}>${esc(n)}</option>`).join('')}
    </select>
  </div>
  <div class="table-wrap"><table>
    <thead><tr><th>Cliente</th><th>Proc.</th><th class="text-right">Receita (US$)</th><th class="text-right">Recebido (US$)</th><th class="text-right">A Receber (US$)</th><th class="text-right">Lucro (US$)</th><th class="text-right" title="Margem consolidada NEXUS + CHALLENGE">Margem</th></tr></thead>
    <tbody>
      ${clientesNexusFiltrados.map(c=>`
        <tr>
          <td><b>${esc(c.cliente)}</b></td>
          <td>${c.proc}</td>
          <td class="text-right mono">US$ ${fmtNum(c.receita)}</td>
          <td class="text-right mono">US$ ${fmtNum(c.recebido)}</td>
          <td class="text-right mono">US$ ${fmtNum(c.aReceber)}</td>
          <td class="text-right mono">US$ ${fmtNum(c.lucro)}</td>
          <td class="text-right">${c.margem===null?'—':fmtPct(c.margem)}</td>
        </tr>
      `).join('') || `<tr><td colspan="7" style="text-align:center;color:#9ca3af;">Sem dados</td></tr>`}
    </tbody>
  </table></div>

  <div class="section-title">Resumo Geral do Grupo</div>
  <div class="grid grid-5">
    ${kpiCard('Receita Total', fmtMoney(receitaTotal), `Margem geral: ${fmtPct(margemGeral)}`, 'var(--accent)')}
    ${kpiCard('Recebido', fmtMoney(recebido), `% recebido: ${fmtPct(receitaTotal? recebido/receitaTotal:0)}`, 'var(--green)')}
    ${kpiCard('A Receber (USD)', 'US$ ' + fmtNum(aReceberUSDCalc), `Em aberto: ${fmtMoney(emAberto)} • ${emAbertoCount} processo(s)`, 'var(--amber)')}
    ${kpiCard('Lucro Bruto', fmtMoney(lucroBruto), `Processos ativos: ${processos.length}`, 'var(--accent2)')}
    ${kpiCard('Saldo de Caixa', fmtMoney(saldoCaixa), `Lucro líq. ano: ${fmtMoney(consolidado.lucroLiquido)}`, 'var(--slate)')}
  </div>

  <div class="section-title">Fluxo de recebimentos — ${anoGraficos}</div>
  <div class="grid grid-2">
    <div class="card"><canvas id="chartRecebimentos" height="160"></canvas></div>
    <div class="card"><canvas id="chartSaldo" height="160"></canvas></div>
  </div>

  <div class="section-title">Pagamentos</div>
  <div class="grid grid-2">
    ${kpiCard('Total de Despesas Pagas', fmtMoney(totalDespesasPagas), `${despesasPagas.length} despesa(s) paga(s)`, 'var(--green)')}
    <div class="card"><canvas id="chartPagamentosMes" height="140"></canvas></div>
  </div>

  </div>
  `;
}

// Card com um valor por ano. itens: [{ano, valor, sub}]; empilhado = um ano embaixo do outro
function kpiCardAnos(label, itens, sub, color, empilhado){
  return `<div class="kpi"><div class="accent-bar" style="background:${color}"></div>
    <div class="label">${label}</div>
    <div class="kpi-anos ${empilhado?'kpi-anos-empilhado':''}">
      ${itens.map(i=>`<div class="kpi-ano"><span class="kpi-ano-tag">${i.ano}</span><span class="kpi-ano-valor mono">${i.valor}</span>${i.sub?`<span class="kpi-ano-sub">${i.sub}</span>`:''}</div>`).join('')}
    </div>
    <div class="sub">${sub}</div></div>`;
}
function kpiCard(label, value, sub, color){
  return `<div class="kpi"><div class="accent-bar" style="background:${color}"></div>
    <div class="label">${label}</div><div class="value">${value}</div><div class="sub">${sub}</div></div>`;
}

let chartRecebimentosRef=null, chartSaldoRef=null, chartPagamentosRef=null;
function desenharGraficosDashboard(fluxo){
  const c1 = document.getElementById('chartRecebimentos');
  const c2 = document.getElementById('chartSaldo');
  if(!c1||!c2) return;
  if(chartRecebimentosRef) chartRecebimentosRef.destroy();
  if(chartSaldoRef) chartSaldoRef.destroy();
  chartRecebimentosRef = new Chart(c1, { type:'bar', data:{ labels: fluxo.map(m=>m.label), datasets:[{ label:'Recebimentos de clientes (R$)', data: fluxo.map(m=>m.recebClientes), backgroundColor:'#4f7cff' }] },
    options:{ plugins:{legend:{display:true, labels:{boxWidth:10,font:{size:11}}}, title:{display:true,text:'Recebimentos mensais',font:{size:12}}}, scales:{y:{beginAtZero:true}} } });
  chartSaldoRef = new Chart(c2, { type:'line', data:{ labels: fluxo.map(m=>m.label), datasets:[{ label:'Saldo final de caixa (R$)', data: fluxo.map(m=>m.saldoFinal), borderColor:'#22d3ee', backgroundColor:'rgba(34,211,238,.15)', fill:true, tension:.3 }] },
    options:{ plugins:{legend:{display:true, labels:{boxWidth:10,font:{size:11}}}, title:{display:true,text:'Evolução do saldo de caixa',font:{size:12}}} } });
}

function desenharChartPagamentos(porMes, ano){
  const c = document.getElementById('chartPagamentosMes');
  if(!c) return;
  if(chartPagamentosRef) chartPagamentosRef.destroy();
  chartPagamentosRef = new Chart(c, { type:'bar', data:{ labels: MESES, datasets:[{ label:'Despesas pagas (R$)', data: porMes, backgroundColor:'#f59e0b' }] },
    options:{ plugins:{legend:{display:false}, title:{display:true,text:'Despesas pagas por mês — '+ano,font:{size:12}}}, scales:{y:{beginAtZero:true}} } });
}
