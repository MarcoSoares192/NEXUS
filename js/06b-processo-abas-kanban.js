// ============================================================
// PROCESSO: ABAS GERAL / FINAN / FILES  +  KANBAN DE EMBARQUES
// GERAL = campos do processo | FINAN = fornecedores (processo_fornecedores)
// FILES = embarque do processo (tabela embarques) e alimenta o kanban
// ============================================================
const ABAS_PROCESSO = ['GERAL','FINAN','FILES'];
const CAMPOS_FILES = ['blAwb','origem','destino','du','aprovacaoDocs','statusEnvio'];

function embarqueDoProcesso(p){ return p ? state.embarques.find(e=>e.processoNumero===p.numero) : undefined; }
function fornecedoresDoProcesso(p){
  return p ? state.processoFornecedores.filter(f=>f.processoId===p.id).sort((a,b)=>a.ordem-b.ordem) : [];
}

// ---------- Coluna do kanban ----------
// Sem Status Envio escolhido, a coluna sai dos dados do próprio processo.
function fornecedorEmAberto(p){
  const e = embarqueDoProcesso(p);
  return fornecedoresDoProcesso(p).some(f=>f.status==='A PAGAR')
    || !!(e && ['Pendente','Parcial'].includes(e.pagamentoFornecedor));
}
function statusEnvioAutomatico(p){
  const embarcado = !!p.dataEmbarque && p.dataEmbarque <= todayISO();
  const recebido = p.statusRecebimento==='Recebido Total';
  if(!embarcado) return (recebido || p.statusRecebimento==='Recebido Parcial') ? 'Aguardando Prontidão de Carga' : 'Aguardando Pagamento para Seguir';
  if(!recebido) return p.valorMoedaSemDue ? 'Embarcado s/ DUE - Passageiro' : 'Embarcado s/ Recebimento';
  return fornecedorEmAberto(p) ? 'Embarcado Fornecedor em Aberto' : 'Finalizado';
}
function statusEnvioDoProcesso(p){
  const e = embarqueDoProcesso(p);
  return (e && e.statusEnvio) || statusEnvioAutomatico(p);
}
// para uma linha da tabela embarques
function statusEnvioEfetivo(r){
  if(r.statusEnvio) return r.statusEnvio;
  const p = state.processos.find(x=>x.numero===r.processoNumero);
  return p ? statusEnvioAutomatico(p) : '';
}

// ---------- Abas dentro do modal de Processo ----------
function renderAbasProcesso(){
  const atual = ui.modal.aba || 'GERAL';
  return `<div class="proc-abas">${ABAS_PROCESSO.map(a=>
    `<button type="button" class="proc-aba ${a===atual?'active':''}" data-aba="${a}" onclick="trocarAbaProcesso('${a}')">${a}</button>`).join('')}</div>`;
}
function trocarAbaProcesso(aba){
  // só mostra/esconde: o que já foi digitado nas outras abas é mantido
  ui.modal.aba = aba;
  document.querySelectorAll('.proc-aba').forEach(b=>b.classList.toggle('active', b.dataset.aba===aba));
  document.querySelectorAll('.proc-painel').forEach(d=>{ d.style.display = d.dataset.aba===aba ? '' : 'none'; });
}
function painelProcesso(aba, html){
  return `<div class="proc-painel" data-aba="${aba}" style="${(ui.modal.aba||'GERAL')===aba?'':'display:none;'}">${html}</div>`;
}

function linhaFinanHTML(f){
  f = f || {};
  const raw = (f.valor===null||f.valor===undefined||f.valor==='') ? '' : Number(f.valor).toFixed(2);
  const op = (lista, v)=> lista.map(o=>`<option ${v===o?'selected':''}>${o}</option>`).join('');
  return `<tr class="finan-linha" data-id="${f.id||''}">
    <td><input type="text" class="fin-fornecedor" placeholder="Fornecedor" value="${esc(f.fornecedor)}"></td>
    <td><input type="text" inputmode="decimal" class="fin-valor" placeholder="0,00" data-raw="${raw}" value="${raw===''?'':fmtMoedaMascara(raw)}" oninput="maskMoedaInput(this)"></td>
    <td><select class="fin-status">${op(STATUS_FORNECEDOR_PROC, f.status||'A PAGAR')}</select></td>
    <td><select class="fin-modo"><option value="">—</option>${op(MODOS_PAGTO_FORNECEDOR, f.modo)}</select></td>
    <td><button type="button" class="btn btn-danger btn-sm" title="Remover fornecedor" onclick="removerLinhaFinan(this)">×</button></td>
  </tr>`;
}
function renderFinanProcesso(p){
  const linhas = fornecedoresDoProcesso(p);
  while(linhas.length<3) linhas.push(null);
  return `
    <table class="finan-tabela">
      <thead><tr><th>Fornecedor</th><th>Valor (R$)</th><th>Status</th><th>Modo</th><th></th></tr></thead>
      <tbody id="finanLinhas">${linhas.map(linhaFinanHTML).join('')}</tbody>
    </table>
    <button type="button" class="btn btn-ghost btn-sm" onclick="adicionarLinhaFinan()">+ Adicionar fornecedor</button>
    <div class="small-muted" style="margin-top:10px;">Controle do processo. Não lança em Despesas nem em Contas a Pagar.</div>`;
}
function adicionarLinhaFinan(){
  const tb = document.getElementById('finanLinhas');
  tb.insertAdjacentHTML('beforeend', linhaFinanHTML());
  tb.lastElementChild.querySelector('input').focus();
}
function removerLinhaFinan(btn){
  btn.closest('tr').remove();
}

function renderFilesProcesso(p){
  const e = Object.assign({}, embarqueDoProcesso(p));
  if(ui.modal.statusEnvioInicial) e.statusEnvio = ui.modal.statusEnvioInicial;
  return CAMPOS_FILES.map(k=>{
    let col = TABLE_DEFS.embarques.colunas.find(c=>c.key===k);
    if(k==='aprovacaoDocs') col = Object.assign({}, col, { label:'Aprovação dos Docs (Status)' });
    if(k==='statusEnvio') col = Object.assign({}, col, { rotuloVazio: 'Automático' + (p ? ' (' + statusEnvioAutomatico(p) + ')' : '') });
    return `<div class="field"><label>${col.label}</label>${fieldInput(col, e[k])}</div>`;
  }).join('') + `<div class="small-muted">O Status Envio define a coluna do processo no kanban do Controle de Embarques. Em "Automático", a coluna segue os dados do processo.</div>`;
}

// lê FINAN e FILES do formulário (antes de gravar, para validar tudo junto)
function lerAbasProcesso(){
  const finan = []; let erro = null;
  document.querySelectorAll('#finanLinhas .finan-linha').forEach(tr=>{
    const v = cls => tr.querySelector('.'+cls);
    const fornecedor = v('fin-fornecedor').value.trim();
    const raw = v('fin-valor').dataset.raw;
    if(!fornecedor && !raw) return; // linha em branco
    if(!fornecedor) erro = 'FINAN: preencha o nome do fornecedor na linha com valor.';
    if(!tr.dataset.id) tr.dataset.id = crypto.randomUUID(); // id fixo: repetir o salvar não duplica
    finan.push({ id: tr.dataset.id, ordem: finan.length, fornecedor, valor: raw, status: v('fin-status').value, modo: v('fin-modo').value });
  });
  const files = {};
  CAMPOS_FILES.forEach(k=>{ files[k] = document.getElementById('f_'+k).value.trim(); });
  return { finan, files, erro };
}

async function salvarAbasProcesso(p, abas){
  // FINAN
  const removidos = fornecedoresDoProcesso(p).filter(f=>!abas.finan.some(x=>x.id===f.id)).map(f=>f.id);
  if(abas.finan.length){
    const { error } = await sb.from('processo_fornecedores').upsert(abas.finan.map(f=>({ ...TABLE_MAP.processoFornecedores.toDb({ ...f, processoId:p.id }), id:f.id })));
    if(error) throw error;
  }
  if(removidos.length){
    const { error } = await sb.from('processo_fornecedores').delete().in('id', removidos);
    if(error) throw error;
  }
  if(abas.finan.length || removidos.length) state.processoFornecedores = await dbListar('processoFornecedores');
  // FILES
  await gravarFilesDoProcesso(p, abas.files);
}

// Grava só os campos informados no embarque do processo; cria o registro se ainda não existir.
async function gravarFilesDoProcesso(p, campos){
  const { data: existente, error } = await sb.from('embarques').select('id').eq('processo_id', p.id).maybeSingle();
  if(error) throw error;
  if(existente){
    const completo = TABLE_MAP.embarques.toDb({ ...campos, processoNumero:p.numero });
    const row = {};
    const dbDe = { blAwb:'bl_awb', origem:'origem', destino:'destino', du:'du', aprovacaoDocs:'aprovacao_docs', statusEnvio:'status_envio' };
    Object.keys(campos).forEach(k=>{ row[dbDe[k]] = completo[dbDe[k]]; });
    const { error: errUp } = await sb.from('embarques').update(row).eq('id', existente.id);
    if(errUp) throw errUp;
  } else {
    if(!Object.values(campos).some(v=>v)) return;
    await dbInserir('embarques', { ...campos, processoNumero:p.numero, empresa:p.empresa, clienteId:p.clienteId });
  }
  state.embarques = await dbListar('embarques');
}

// ---------- KANBAN ----------
const KANBAN_COLUNAS = [
  { status:'Aguardando Pagamento para Seguir', titulo:'Pedidos fechados aguardando pagamento para seguir' },
  { status:'Aguardando Prontidão de Carga', titulo:'Aguardando prontidão de carga' },
  { status:'Embarcado s/ Recebimento', titulo:'Embarcados s/ recebimento' },
  { status:'Embarcado s/ DUE - Passageiro', titulo:'Embarcados s/ DUE - passageiro' },
  { status:'Embarcado Fornecedor em Aberto', titulo:'Embarcados fornecedor em aberto' },
  { status:'Finalizado', titulo:'Finalizados' },
];

function setEmbarquesVista(v){ ui.embarquesVista = v; render(); }

function cartaoKanban(p){
  const e = embarqueDoProcesso(p) || {};
  const status = statusEnvioDoProcesso(p);
  const itens = [e.blAwb, e.origem, e.destino, e.aprovacaoDocs==='OK' || e.aprovacaoDocs==='N/A'];
  if(!p.valorMoedaSemDue) itens.push(e.du);
  const feitos = itens.filter(Boolean).length;
  const aguardando = KANBAN_COLUNAS.findIndex(c=>c.status===status) < 2;
  const data = p.dataEmbarque || e.etd;
  const atrasado = aguardando && data && data < todayISO();
  return `<div class="kb-card" draggable="true" title="Clique para abrir. Arraste para mudar de coluna."
      ondragstart="event.dataTransfer.setData('text/plain','${p.id}')" onclick="openModal('processos','${p.id}',{aba:'FILES'})">
    <div class="kb-card-titulo">${esc([p.numero, clienteNome(p.clienteId), e.modal, p.descricao].filter(Boolean).join(' - '))}</div>
    ${e.origem||e.destino ? `<div class="small-muted">${esc(e.origem||'—')} → ${esc(e.destino||'—')}</div>` : ''}
    <div class="kb-card-info">
      ${data ? `<span class="${atrasado?'kb-atraso':''}">${fmtDate(data)}</span>` : ''}
      <span title="Itens do FILES preenchidos">☑ ${feitos}/${itens.length}</span>
      ${e.aprovacaoDocs ? `<span class="badge ${corStatusEmbarque(e.aprovacaoDocs)}">Docs: ${esc(e.aprovacaoDocs)}</span>` : ''}
    </div>
  </div>`;
}

function renderKanbanEmbarques(){
  const busca = (uiFiltros.kanbanEmbarques||{}).busca || '';
  const alvo = semAcento(busca.trim());
  const todos = porEmpresa(state.processos).filter(p=>{
    if(!alvo) return true;
    const e = embarqueDoProcesso(p) || {};
    return semAcento([p.numero, clienteNome(p.clienteId), p.descricao, e.blAwb, e.du, e.origem, e.destino].filter(Boolean).join(' ')).includes(alvo);
  });
  const grupos = {};
  todos.forEach(p=>{ (grupos[statusEnvioDoProcesso(p)] ||= []).push(p); });
  const cancelados = (grupos['Cancelado']||[]).length;
  return `
  <div style="display:flex;gap:10px;align-items:center;margin-bottom:12px;">
    <input type="text" id="kanbanBusca" class="kb-busca" placeholder="Buscar processo, cliente, BL/AWB, DU-E..." value="${esc(busca)}" oninput="aplicarFiltroColuna('kanbanEmbarques','busca',this.value)">
    ${cancelados ? `<span class="small-muted">${cancelados} cancelado(s) fora do quadro</span>` : ''}
  </div>
  <div class="kb-quadro">
    ${KANBAN_COLUNAS.map((c,i)=>{
      const cards = (grupos[c.status]||[]).slice().sort((a,b)=>String(b.numero).localeCompare(String(a.numero)));
      return `<div class="kb-coluna" ondragover="event.preventDefault();this.classList.add('kb-alvo')" ondragleave="this.classList.remove('kb-alvo')"
          ondrop="event.preventDefault();this.classList.remove('kb-alvo');moverCartaoKanban(event.dataTransfer.getData('text/plain'),${i})">
        <div class="kb-topo"><span>${c.titulo}</span><span class="kb-qtd">${cards.length}</span></div>
        <div class="kb-cards">${cards.map(cartaoKanban).join('')}</div>
        <button class="kb-add" onclick="openModal('processos',null,{statusEnvioInicial:KANBAN_COLUNAS[${i}].status})">+ Adicionar um cartão</button>
      </div>`;
    }).join('')}
  </div>`;
}

async function moverCartaoKanban(processoId, idx){
  const p = state.processos.find(x=>x.id===processoId);
  const destino = KANBAN_COLUNAS[idx].status;
  if(!p || statusEnvioDoProcesso(p)===destino) return;
  try{
    // voltar para a coluna que os dados já indicam = volta ao modo automático
    await gravarFilesDoProcesso(p, { statusEnvio: destino===statusEnvioAutomatico(p) ? '' : destino });
  }catch(e){
    alert('Erro ao mover o processo: ' + e.message);
  }
  render();
}
