// ============================================================
// CLIENTES / PROCESSOS / DESPESAS
// ============================================================
function renderClientes(){
  return renderCrudTable('clientes');
}

function renderProcessos(){
  const extras = [
    { label:'A Receber Est. (USD)', render: p => { const v=procAReceberEstUSD(p); return v===null? '—' : `<span class="mono">US$ ${fmtNum(v)}</span>`; } },
  ];
  const def = TABLE_DEFS.processos;
  const linhasBase = porEmpresa(state.processos);
  const linhasFiltradas = def.filtravel ? linhasComFiltro('processos', def.colunas, linhasBase) : linhasBase;
  const totalProcessos = linhasFiltradas.length;
  const porAno = agruparPorAno(linhasFiltradas, anoDoProcesso).map(g=>({ ano:g.ano, valor:g.linhas.length }));
  const totalAtraso = linhasFiltradas.filter(p=>p.statusRecebimento==='Pendente').length;
  const totalAEmbarcar = linhasFiltradas.filter(p=>!p.dataEmbarque).length;
  const kpis = `
  <div class="grid grid-3" style="margin-bottom:14px;">
    ${kpiCardAnos('Nº Processos', porAno, `Total: ${totalProcessos}`, 'var(--accent)')}
    ${kpiCard('Atraso', totalAtraso, 'Status Recebimento = Pendente', 'var(--amber)')}
    ${kpiCard('A Embarcar', totalAEmbarcar, 'Sem Data de Embarque', 'var(--slate)')}
  </div>`;
  return kpis + renderCrudTable('processos', extras);
}

// ---------- CONTROLE DE EMBARQUES ----------
const STATUS_ENVIO_JA_EMBARCADO = ['Embarcado s/ Recebimento','Embarcado s/ DUE - Passageiro','Embarcado Fornecedor em Aberto','Finalizado','Cancelado'];
function embarqueAtrasadoNoEmbarque(r){
  return !!r.etd && r.etd < todayISO() && !STATUS_ENVIO_JA_EMBARCADO.includes(statusEnvioEfetivo(r));
}
function embarqueEtaVencido(r){
  return !!r.eta && r.eta < todayISO() && !['Finalizado','Cancelado'].includes(statusEnvioEfetivo(r));
}
function corStatusEmbarque(v){
  if(['OK','Pago','Finalizado'].includes(v)) return 'badge-green';
  if(['Pendente','Cancelado'].includes(v)) return 'badge-red';
  if(String(v).startsWith('Embarcado')) return 'badge-blue';
  if(v==='N/A') return 'badge-slate';
  return 'badge-amber';
}
const CAMPOS_DOC_EMBARQUE = ['arclla','certificadoOrigem','invoicePacking','aprovacaoDocs','ordemCompra'];
function renderEmbarques(){
  const lista = ui.embarquesVista==='lista';
  return `<div class="pill-tabs">
    <div class="pill-tab ${lista?'':'active'}" onclick="setEmbarquesVista('kanban')">Kanban</div>
    <div class="pill-tab ${lista?'active':''}" onclick="setEmbarquesVista('lista')">Lista detalhada</div>
  </div>` + (lista ? renderListaEmbarques() : renderKanbanEmbarques());
}
function renderListaEmbarques(){
  const def = TABLE_DEFS.embarques;
  const linhas = linhasComFiltro('embarques', def.colunas, porEmpresa(state.embarques)).filter(r=>r.statusEnvio!=='Cancelado');
  const aEmbarcar = linhas.filter(r=>!STATUS_ENVIO_JA_EMBARCADO.includes(statusEnvioEfetivo(r))).length;
  const emTransito = linhas.filter(r=>statusEnvioEfetivo(r).startsWith('Embarcado')).length;
  const entregues = linhas.filter(r=>statusEnvioEfetivo(r)==='Finalizado').length;
  const docsPend = linhas.filter(r=>CAMPOS_DOC_EMBARQUE.some(k=>r[k]==='Pendente')).length;
  const pagtoPend = linhas.filter(r=>r.pagamentoCliente==='Pendente'||r.pagamentoFornecedor==='Pendente').length;
  const kpis = `
  <div class="grid grid-5" style="margin-bottom:14px;">
    ${kpiCard('A Embarcar', aEmbarcar, 'Ainda não embarcado', 'var(--amber)')}
    ${kpiCard('Embarcados', emTransito, 'Embarcado, ainda não finalizado', 'var(--accent)')}
    ${kpiCard('Finalizados', entregues, 'Status Envio = Finalizado', 'var(--green)')}
    ${kpiCard('Docs Pendentes', docsPend, 'Algum documento "Pendente"', 'var(--red)')}
    ${kpiCard('Pagamentos Pendentes', pagtoPend, 'Cliente ou fornecedor "Pendente"', 'var(--slate)')}
  </div>`;
  return kpis + renderCrudTable('embarques');
}

function renderDespesasPorEmpresa(tabela, empresa, simbolo){
  const extras = [
    { label:'Saldo', render: d => { const v=despSaldo(d); return v===null? '—' : `${simbolo} ${fmtNum(v)}`; } },
  ];
  const linhas = state.despesas.filter(d=>d.empresa===empresa);
  const totalPago = linhas.reduce((s,d)=>s+(Number(d.valorPago)||0),0);
  const porAno = agruparPorAno(linhas, anoDaDespesa).map(g=>({
    ano:g.ano, valor: simbolo + ' ' + fmtNum(g.linhas.reduce((s,d)=>s+(Number(d.valorPago)||0),0)), sub: `${g.linhas.length} despesa(s)`,
  }));
  const porCC = {};
  linhas.forEach(d=>{ if(!d.centroCusto) return; porCC[d.centroCusto] = (porCC[d.centroCusto]||0) + (Number(d.valorPago)||0); });
  const top3 = Object.entries(porCC).map(([centro,valor])=>({centro,valor})).sort((a,b)=>b.valor-a.valor).slice(0,3);
  setTimeout(()=>desenharChartTop3CentroCusto(top3, simbolo), 0);
  return `
  <div class="grid grid-2" style="margin-bottom:18px;">
    ${kpiCardAnos('Total de Despesas', porAno, `Total geral: ${simbolo} ${fmtNum(totalPago)} • ${linhas.length} despesa(s)`, 'var(--green)')}
    <div class="card"><canvas id="chartTop3CC" height="100"></canvas></div>
  </div>
  ${renderCrudTable(tabela, extras)}
  `;
}
function renderFecharCambio(){
  const pendentes = state.processos.filter(p => !p.valorMoedaSemDue && (p.valorCambio===null||p.valorCambio===undefined||p.valorCambio===''));
  if(!pendentes.length){
    return `<div class="empty-state"><div class="big">✓</div><div>Nenhum processo com Valor Câmbio em aberto. Tudo fechado.</div></div>`;
  }
  return `
  <div class="hint">Processos com Valor Câmbio ainda em branco (exceto os marcados como SEM DUE). Dê duplo clique na linha, ou clique em Editar, pra abrir o processo e preencher o Valor Câmbio.</div>
  <div class="table-wrap"><table>
    <thead><tr>
      <th>Nº Processo</th><th>Cliente</th><th>Descrição</th>
      <th class="text-right">Valor CH</th><th class="text-right">Valor NEXUS (US$)</th><th></th>
    </tr></thead>
    <tbody>
      ${pendentes.map(p=>`
        <tr ondblclick="openModal('processos','${p.id}')" style="cursor:pointer;">
          <td><b>${esc(p.numero)}</b></td>
          <td>${esc(clienteNome(p.clienteId))}</td>
          <td>${esc(p.descricao||'—')}</td>
          <td class="text-right mono">${p.valorMoeda? fmtNum(p.valorMoeda) : '—'}</td>
          <td class="text-right mono">US$ ${fmtNum(p.valorNexus||0)}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="openModal('processos','${p.id}')">Editar</button></td>
        </tr>
      `).join('')}
    </tbody>
  </table></div>
  `;
}

function renderContasBancarias(){
  const extras = [
    { label:'Saldo Atual', render: c => {
      const saldo = saldoContaBancaria(c);
      const simbolo = c.moeda==='USD'?'US$':(c.moeda==='BRL'?'R$':c.moeda);
      return `<span class="mono" style="font-weight:700;color:${saldo>=0?'#15803d':'#b91c1c'}">${simbolo} ${fmtNum(saldo)}</span>`;
    } },
  ];
  return renderCrudTable('contasBancarias', extras);
}

function renderDespesasNexus(){ return renderDespesasPorEmpresa('despesasNexus', 'NEXUS', 'US$'); }
function renderDespesasCH(){ return renderDespesasPorEmpresa('despesasCH', 'CHALLENGE', 'R$'); }

let chartTop3CCRef = null;
function desenharChartTop3CentroCusto(top3, simbolo){
  const c = document.getElementById('chartTop3CC');
  if(!c) return;
  if(chartTop3CCRef) chartTop3CCRef.destroy();
  chartTop3CCRef = new Chart(c, { type:'bar', data:{ labels: top3.map(t=>t.centro), datasets:[{ label:`Pago (${simbolo||'R$'})`, data: top3.map(t=>t.valor), backgroundColor:['#4f7cff','#22d3ee','#f59e0b'] }] },
    options:{ indexAxis:'y', plugins:{legend:{display:false}, title:{display:true,text:'Top 3 Centro de Custo (pago)',font:{size:12}}}, scales:{x:{beginAtZero:true}} } });
}
