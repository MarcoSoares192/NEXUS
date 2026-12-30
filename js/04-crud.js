// ============================================================
// MOTOR GENÉRICO DE CRUD (tabela + modal)
// ============================================================
function fieldInput(col, value, extra, dadosAtuais){
  extra = extra || '';
  value = value===undefined||value===null? '' : value;
  const common = `id="f_${col.key}" data-key="${col.key}"`;
  if(col.type==='select'){
    let opts = col.options || [];
    if(col.key==='statusRecebimento' && dadosAtuais && dadosAtuais.statusRecebimento==='Em Atraso'){
      opts = opts.filter(o=> o==='Em Atraso' || o==='Pendente');
    }
    return `<select ${common} ${extra}>
      <option value="">${esc(col.rotuloVazio||'—')}</option>
      ${opts.map(o=>`<option value="${esc(o)}" ${String(value)===String(o)?'selected':''}>${esc(o)}</option>`).join('')}
    </select>`;
  }
  if(col.type==='clienteSelect'){
    return `<select ${common}>
      <option value="">—</option>
      ${state.clientes.map(c=>`<option value="${c.id}" ${String(value)===String(c.id)?'selected':''}>${esc(c.nome)}</option>`).join('')}
    </select>`;
  }
  if(col.type==='processoSelect'){
    const dlId = 'dl_'+col.key;
    return `<input type="text" ${common} list="${dlId}" value="${esc(value)}" autocomplete="off"
      placeholder="${col.placeholderAdm? 'Digite o nº do processo (em branco = ADMINISTRATIVO)' : 'Digite o nº do processo'}">
    <datalist id="${dlId}">
      ${state.processos.map(p=>`<option value="${esc(p.numero)}">${esc(p.numero)} — ${esc(clienteNome(p.clienteId))}</option>`).join('')}
    </datalist>`;
  }
  if(col.type==='contaBancariaSelect'){
    const opcoes = col.empresaFiltroFixo ? state.contasBancarias.filter(c=>c.empresa===col.empresaFiltroFixo) : state.contasBancarias;
    return `<select ${common} ${extra}>
      <option value="">—</option>
      ${opcoes.map(c=>`<option value="${c.id}" ${String(value)===String(c.id)?'selected':''}>${col.empresaFiltroFixo?'':esc(c.empresa)+' — '}${esc(c.nome)} (${esc(c.moeda)})</option>`).join('')}
    </select>`;
  }
  if(col.type==='date') return `<input type="date" ${common} value="${esc(value)}">`;
  if(col.type==='number') return `<input type="number" step="any" ${common} value="${esc(value)}">`;
  if(col.type==='moeda'){
    const raw = (value===''||value===null||value===undefined) ? '' : Number(value).toFixed(2);
    const display = raw===''? '' : fmtMoedaMascara(raw);
    return `<input type="text" inputmode="decimal" ${common} data-raw="${raw}" value="${display}" oninput="maskMoedaInput(this)">`;
  }
  if(col.type==='moedaOuSemDue'){
    const semDue = !!(dadosAtuais && dadosAtuais[col.key+'SemDue']);
    const raw = (!semDue && value!==''&&value!==null&&value!==undefined) ? Number(value).toFixed(2) : '';
    const display = raw===''? '' : fmtMoedaMascara(raw);
    return `
      <input type="text" inputmode="decimal" id="f_${col.key}" data-key="${col.key}" data-raw="${raw}" value="${display}"
        oninput="maskMoedaInput(this)" ${semDue?'disabled':''} style="margin-bottom:6px;">
      <label style="display:flex;align-items:center;gap:6px;font-weight:400;font-size:12px;color:#6b7280;">
        <input type="checkbox" id="f_${col.key}_semDue" onchange="toggleSemDue('${col.key}', this.checked)" ${semDue?'checked':''}>
        SEM DUE — não vai para a Challenge no Brasil (não considerar valor)
      </label>`;
  }
  if(col.type==='textarea') return `<textarea rows="2" ${common}>${esc(value)}</textarea>`;
  return `<input type="text" ${common} value="${esc(value)}">`;
}

// Máscara de digitação estilo contábil: usuário digita só números, os últimos 2 viram centavos.
function fmtMoedaMascara(rawStr){
  const n = Number(rawStr)||0;
  const negativo = n<0;
  const abs = Math.abs(n).toFixed(2);
  const [intPart, centPart] = abs.split('.');
  const intFmt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  return (negativo?'-':'') + intFmt + ',' + centPart;
}
function maskMoedaInput(el){
  let digits = el.value.replace(/\D/g,'');
  if(!digits){ el.dataset.raw=''; el.value=''; return; }
  digits = digits.replace(/^0+(?=\d)/,'');
  while(digits.length<3) digits = '0'+digits;
  const intPart = digits.slice(0,-2), centPart = digits.slice(-2);
  el.dataset.raw = intPart + '.' + centPart;
  el.value = fmtMoedaMascara(el.dataset.raw);
}

function openModal(tabela, id, opcoes){
  const def = TABLE_DEFS[tabela];
  const tabelaReal = def.tabelaReal || tabela;
  let dados = id ? state[tabelaReal].find(r=>r.id===id) : {};
  if(!id && tabela==='processos' && typeof nextProcessoNumero==='function'){
    dados = Object.assign({ numero: nextProcessoNumero(todayISO()), statusRecebimento: 'Pendente' }, dados);
  }
  if(!id && def.valoresPadrao){ dados = Object.assign({}, def.valoresPadrao, dados); }
  if(!id && def.empresaFixa){ dados = Object.assign({ empresa: def.empresaFixa }, dados); }
  ui.modal = Object.assign({ tabela, id: id||null, def, dados: Object.assign({}, dados) }, opcoes);
  render();
}
function closeModal(){ ui.modal = null; render(); }

function renderModal(){
  const { def, dados, id, tabela } = ui.modal;
  const ehProcesso = tabela==='processos';
  const procAtual = ehProcesso && id ? state.processos.find(p=>p.id===id) : null;
  const camposHTML = def.colunas.map(col => `
          <div class="field">
            <label ${tabela==='contasPagar' && col.key==='valor' ? 'id="lbl_valor_cap"' : ''}>${tabela==='contasPagar' && col.key==='valor' ? (dados.empresa==='NEXUS'?'Valor (US$)':'Valor (R$)') : col.label}${col.obrigatorio?' *':''}</label>
            ${fieldInput(col, dados[col.key], (tabela==='contasPagar' && col.key==='empresa') ? `onchange="atualizarLabelValorCAP(this.value)"` : '', dados)}
          </div>
        `).join('');
  return `
  <div class="modal-overlay">
    <div class="modal">
      <h3>${id? 'Editar' : 'Novo'} — ${def.titulo}</h3>
      <div class="modal-sub">${def.subtitulo||''}</div>
      <form id="modalForm" onsubmit="event.preventDefault(); salvarModal();">
        ${ehProcesso
          ? renderAbasProcesso() + painelProcesso('GERAL', camposHTML) + painelProcesso('FINAN', renderFinanProcesso(procAtual)) + painelProcesso('FILES', renderFilesProcesso(procAtual))
          : camposHTML}
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn btn-primary">Salvar</button>
        </div>
      </form>
    </div>
  </div>`;
}

function atualizarLabelValorCAP(empresa){
  const lbl = document.getElementById('lbl_valor_cap');
  if(lbl) lbl.textContent = (empresa==='NEXUS' ? 'Valor (US$)' : 'Valor (R$)') + ' *';
}
function toggleSemDue(key, checked){
  const input = document.getElementById('f_'+key);
  if(!input) return;
  input.disabled = checked;
  if(checked){ input.value=''; input.dataset.raw=''; }
}

async function salvarModal(){
  const { tabela, id, def } = ui.modal;
  const tabelaReal = def.tabelaReal || tabela;
  const novo = {};
  let erro = null;
  def.colunas.forEach(col=>{
    const el = document.getElementById('f_'+col.key);
    let v = el.value;
    if(col.type==='number') v = v===''? '' : Number(v);
    if(col.type==='moeda') v = (el.dataset.raw===undefined || el.dataset.raw==='') ? '' : Number(el.dataset.raw);
    if(col.type==='moedaOuSemDue'){
      const semDueEl = document.getElementById('f_'+col.key+'_semDue');
      const semDue = semDueEl ? semDueEl.checked : false;
      novo[col.key+'SemDue'] = semDue;
      v = semDue ? '' : ((el.dataset.raw===undefined || el.dataset.raw==='') ? '' : Number(el.dataset.raw));
    }
    if(col.obrigatorio && !v && v!==0) erro = `Preencha o campo "${col.label}".`;
    if(col.type==='processoSelect' && v && !state.processos.some(p=>p.numero===v)){
      erro = `Nº de processo "${v}" não encontrado. Selecione uma opção da lista de sugestões.`;
    }
    novo[col.key] = v;
  });
  if(def.empresaFixa) novo.empresa = def.empresaFixa;
  if(erro){ if(tabela==='processos') trocarAbaProcesso('GERAL'); alert(erro); return; }
  const abas = tabela==='processos' ? lerAbasProcesso() : null;
  if(abas && abas.erro){ trocarAbaProcesso('FINAN'); alert(abas.erro); return; }
  if(tabela==='embarques' && state.embarques.some(e=>e.processoNumero===novo.processoNumero && e.id!==id)){
    alert(`O processo ${novo.processoNumero} já tem um embarque cadastrado. Edite o registro existente.`); return;
  }
  const btn = document.querySelector('#modalForm button[type="submit"]');
  if(btn){ btn.disabled = true; btn.textContent = 'Salvando...'; }
  try{
    let salvo;
    if(id){
      const idxAtual = state[tabelaReal].findIndex(r=>r.id===id);
      // mantém campos que não aparecem no formulário (ex.: ref, vencimento, conta bancária)
      const completo = Object.assign({}, state[tabelaReal][idxAtual], novo);
      salvo = await dbAtualizar(tabelaReal, id, completo);
      const idx = state[tabelaReal].findIndex(r=>r.id===id);
      state[tabelaReal][idx] = salvo;
    } else {
      salvo = await dbInserir(tabelaReal, novo);
      state[tabelaReal].push(salvo);
      if(abas) ui.modal.id = salvo.id; // se FINAN/FILES falhar, salvar de novo não duplica o processo
    }
    if(abas) await salvarAbasProcesso(salvo, abas);
    if(tabelaReal==='despesas'){
      await sincronizarContaAPagarDaDespesa(salvo);
      state.contasPagar = await dbListar('contasPagar');
    }
    if(tabelaReal==='despAdm'){
      await sincronizarContaAPagarDoDespAdm(salvo);
      state.contasPagar = await dbListar('contasPagar');
    }
    if(tabelaReal==='processos'){
      await sincronizarContaAReceberDoProcesso(salvo);
      state.contasReceber = await dbListar('contasReceber');
    }
    if(tabelaReal==='contasPagar'){
      await sincronizarDespesaDaContaPagar(salvo);
      state.despesas = await dbListar('despesas');
    }
    closeModal();
  }catch(e){
    alert('Erro ao salvar no banco: ' + e.message);
    if(btn){ btn.disabled = false; btn.textContent = 'Salvar'; }
  }
}

async function excluirLinha(tabela, id){
  if(!confirm('Excluir este registro?')) return;
  const def = TABLE_DEFS[tabela];
  const tabelaReal = def.tabelaReal || tabela;
  try{
    if(tabelaReal==='processos'){
      await sb.from('contas_receber').delete().eq('processo_id', id).eq('ref','VALOR NEXUS (auto)');
    }
    await dbExcluir(tabelaReal, id);
    state[tabelaReal] = state[tabelaReal].filter(r=>r.id!==id);
    if(tabelaReal==='processos'){
      state.cotacoes = state.cotacoes.map(c => (c.processoGerado && !state.processos.find(p=>p.numero===c.processoGerado)) ? {...c, processoGerado:null} : c);
    }
    if(tabelaReal==='despesas'){
      // a exclusão da despesa já cai em cascata no banco (contas_pagar.despesa_id)
      state.contasPagar = state.contasPagar.filter(r=>r.despesaId!==id);
    }
    if(tabelaReal==='despAdm'){
      state.contasPagar = state.contasPagar.filter(r=>r.despAdmId!==id);
    }
    if(tabelaReal==='processos'){
      state.embarques = await dbListar('embarques');
      state.processoFornecedores = state.processoFornecedores.filter(f=>f.processoId!==id);
      // já removemos o título automático de Contas a Receber acima; recarrega pra refletir
      state.contasReceber = await dbListar('contasReceber');
    }
    render();
  }catch(e){
    alert('Erro ao excluir no banco: ' + e.message);
  }
}

let uiFiltros = {}; // { tabela: { colKey: valor } }
const FILTRO_VAZIO = '__VAZIO__';
const MESES_PT = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
function semAcento(t){ return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
// célula "vazia" = sem valor; processos marcados SEM DUE não contam como vazios nas colunas de câmbio/valor CH
function celulaVazia(c, r){
  const v = r[c.key];
  const vazio = v===''||v===null||v===undefined;
  if(!vazio) return false;
  if((c.key==='valorMoeda'||c.key==='valorCambio'||c.key==='dataFechCambio') && r.valorMoedaSemDue) return false;
  return true;
}

function aplicarFiltroColuna(tabela, key, valor){
  (uiFiltros[tabela] ||= {})[key] = valor;
  const ativo = document.activeElement;
  const ativoId = ativo && ativo.id;
  const selStart = ativo && typeof ativo.selectionStart==='number' ? ativo.selectionStart : null;
  const selEnd = ativo && typeof ativo.selectionEnd==='number' ? ativo.selectionEnd : null;
  render();
  if(ativoId){
    const el = document.getElementById(ativoId);
    if(el){
      el.focus();
      if(selStart!=null && el.setSelectionRange){
        try{ el.setSelectionRange(selStart, selEnd); }catch(e){}
      }
    }
  }
}
function limparFiltrosColuna(tabela){
  uiFiltros[tabela] = {};
  render();
}
function linhasComFiltro(tabela, colunas, linhas){
  const filtros = uiFiltros[tabela] || {};
  const ativos = Object.keys(filtros).filter(k=>filtros[k]);
  if(!ativos.length) return linhas;
  return linhas.filter(r => ativos.every(key=>{
    const c = colunas.find(x=>x.key===key);
    const f = filtros[key];
    if(!c) return true;
    if(f===FILTRO_VAZIO) return celulaVazia(c, r);
    if(c.type==='select' || c.type==='clienteSelect') return String(r[key]||'')===f;
    // datas: busca pelo formato exibido (dd/mm/aaaa); valores em moeda: pelo valor formatado (ex.: 18.900,00)
    if(c.type==='date' && /^[a-zçã]+([\s\/\-]*\d{0,4})?$/i.test(f.trim()) && /[a-zç]/i.test(f)){
      // busca por nome do mês: "ago" -> agosto; aceita ano opcional ("ago 2026")
      const m = /^([a-zçã]+)[\s\/\-]*(\d{0,4})$/i.exec(f.trim());
      const nome = semAcento(m[1]);
      if(!r[key]) return false;
      const d = parseDate(r[key]); if(!d) return false;
      const mesOk = semAcento(MESES_PT[d.getMonth()]).startsWith(nome);
      return mesOk && (!m[2] || String(d.getFullYear()).startsWith(m[2]));
    }
    let texto = String(r[key]===null||r[key]===undefined ? '' : r[key]);
    if(c.type==='date' && r[key]) texto += ' ' + fmtDate(r[key]);
    if((c.type==='moeda'||c.type==='moedaOuSemDue') && r[key]!==''&&r[key]!==null&&r[key]!==undefined && !isNaN(r[key])) texto += ' ' + fmtMoedaMascara(Number(r[key]).toFixed(2));
    return texto.toLowerCase().includes(f.trim().toLowerCase());
  }));
}
function renderFiltroCelula(tabela, c, linhasBase){
  const atual = (uiFiltros[tabela] && uiFiltros[tabela][c.key]) || '';
  if(c.type==='select'){
    const valores = [...new Set(linhasBase.map(r=>r[c.key]).filter(v=>v))].sort();
    return `<select onchange="aplicarFiltroColuna('${tabela}','${c.key}',this.value)" class="filtro-input">
      <option value="">Todos</option>
      ${valores.map(v=>`<option value="${esc(v)}" ${atual===v?'selected':''}>${esc(v)}</option>`).join('')}
    </select>`;
  }
  if(c.type==='clienteSelect'){
    const ids = [...new Set(linhasBase.map(r=>r[c.key]).filter(v=>v))];
    const comNome = ids.map(id=>({id, nome:clienteNome(id)})).sort((a,b)=>a.nome.localeCompare(b.nome));
    return `<select onchange="aplicarFiltroColuna('${tabela}','${c.key}',this.value)" class="filtro-input">
      <option value="">Todos</option>
      ${comNome.map(o=>`<option value="${o.id}" ${atual===o.id?'selected':''}>${esc(o.nome)}</option>`).join('')}
    </select>`;
  }
  const vazioAtivo = atual===FILTRO_VAZIO;
  const input = `<input type="text" id="filtro_${tabela}_${c.key}" placeholder="Buscar..." value="${vazioAtivo?'':esc(atual)}" ${vazioAtivo?'disabled':''} oninput="aplicarFiltroColuna('${tabela}','${c.key}',this.value)" class="filtro-input">`;
  if(!c.filtroVazio) return input;
  return input + `<label style="display:flex;align-items:center;gap:4px;margin-top:4px;font-size:11px;font-weight:600;color:#6b7280;text-transform:none;letter-spacing:0;cursor:pointer;">
    <input type="checkbox" id="filtroVazio_${tabela}_${c.key}" ${vazioAtivo?'checked':''} onchange="aplicarFiltroColuna('${tabela}','${c.key}',this.checked?FILTRO_VAZIO:'')"> Vazio</label>`;
}

// ---------- grupos por ano na tabela (abre/fecha como as pastas do Outlook) ----------
let anosRecolhidos = {}; // { 'tabela|ano': true } — lembrado no navegador
try{ anosRecolhidos = JSON.parse(localStorage.getItem('nexus_anos_recolhidos')) || {}; }catch(e){}
function alternarGrupoAno(botao, chave){
  const recolher = !anosRecolhidos[chave];
  if(recolher) anosRecolhidos[chave] = true; else delete anosRecolhidos[chave];
  try{ localStorage.setItem('nexus_anos_recolhidos', JSON.stringify(anosRecolhidos)); }catch(e){}
  botao.setAttribute('aria-expanded', String(!recolher));
  botao.closest('tbody').nextElementSibling.hidden = recolher;
}
function renderCorpoPorAno(tabela, linhas, anoDe, nColunas, renderLinha){
  return agruparPorAno(linhas, anoDe).map(g=>{
    const chave = tabela+'|'+g.ano;
    const recolhido = !!anosRecolhidos[chave];
    return `<tbody><tr class="grupo-ano"><td colspan="${nColunas}">
        <button type="button" class="grupo-ano-btn" aria-expanded="${!recolhido}" onclick="alternarGrupoAno(this,'${chave}')"><span class="grupo-ano-seta"></span>${g.ano}<span class="grupo-ano-qtd">${g.linhas.length}</span></button>
      </td></tr></tbody>
      <tbody ${recolhido?'hidden':''}>${g.linhas.length ? g.linhas.map(renderLinha).join('')
        : `<tr><td colspan="${nColunas}" class="small-muted" style="padding-left:34px;">Nenhum lançamento em ${g.ano}.</td></tr>`}</tbody>`;
  }).join('');
}

function renderCrudTable(tabela, colunasExtras){
  const def = TABLE_DEFS[tabela];
  const tabelaReal = def.tabelaReal || tabela;
  const linhasBase = def.empresaFixa ? state[tabelaReal].filter(r=>r.empresa===def.empresaFixa) : porEmpresa(state[tabelaReal]);
  const colunas = def.colunas;
  if(!linhasBase.length){
    return `
    <div class="hint">${def.subtitulo||''}</div>
    <div style="margin-bottom:14px;"><button class="btn btn-primary" onclick="openModal('${tabela}')">+ Novo registro</button></div>
    <div class="empty-state">
      <div class="big">—</div>
      <div>Nenhum registro cadastrado ainda.</div>
    </div>`;
  }
  const linhas = def.filtravel ? linhasComFiltro(tabela, colunas, linhasBase) : linhasBase;
  const temFiltroAtivo = def.filtravel && Object.values(uiFiltros[tabela]||{}).some(v=>v);
  const nColunas = colunas.length + (colunasExtras||[]).length + 1;
  const renderLinha = r=>`
        <tr class="${def.linhaClass ? def.linhaClass(r) : ''}" ${def.dblClickEdit ? `ondblclick="openModal('${tabela}','${r.id}')" style="cursor:pointer;"` : ''}>
          ${colunas.map(c=>`<td class="${(c.alertaSeVazio && !r[c.key]) || (c.alertaSe && c.alertaSe(r)) ? 'cell-alert' : ''}">${formatCellValue(c, r[c.key], r)}</td>`).join('')}
          ${(colunasExtras||[]).map(c=>`<td>${c.render(r)}</td>`).join('')}
          <td>
            <button class="btn btn-ghost btn-sm" onclick="openModal('${tabela}','${r.id}')">Editar</button>
            <button class="btn btn-danger btn-sm" onclick="excluirLinha('${tabela}','${r.id}')">Excluir</button>
          </td>
        </tr>
      `;
  return `
  <div class="hint">${def.subtitulo||''}</div>
  <div style="margin-bottom:14px;display:flex;gap:8px;align-items:center;">
    <button class="btn btn-primary" onclick="openModal('${tabela}')">+ Novo registro</button>
    ${temFiltroAtivo ? `<button class="btn btn-ghost btn-sm" onclick="limparFiltrosColuna('${tabela}')">Limpar filtros</button>` : ''}
  </div>
  <div class="table-wrap"><table class="${def.primeiraColunaFixa ? 'table-frozen-first' : ''}">
    <thead>
      <tr>
        ${colunas.map(c=>`<th>${c.label}</th>`).join('')}
        ${(colunasExtras||[]).map(c=>`<th>${c.label}</th>`).join('')}
        <th></th>
      </tr>
      ${def.filtravel ? `<tr class="filtro-row">
        ${colunas.map(c=>`<th>${renderFiltroCelula(tabela, c, linhasBase)}</th>`).join('')}
        ${(colunasExtras||[]).map(()=>'<th></th>').join('')}
        <th></th>
      </tr>` : ''}
    </thead>
    ${!linhas.length ? `<tbody><tr><td colspan="${nColunas}" class="small-muted" style="text-align:center;padding:16px;">Nenhum resultado com os filtros aplicados.</td></tr></tbody>`
      : def.anoDe ? renderCorpoPorAno(tabela, linhas, def.anoDe, nColunas, renderLinha)
      : `<tbody>${linhas.map(renderLinha).join('')}</tbody>`}
  </table></div>`;
}
function formatCellValue(col, v, row){
  if(col.textoSeVazio && !v) return esc(col.textoSeVazio(row));
  if(row && row.valorMoedaSemDue && (col.key==='dataFechCambio' || col.key==='valorCambio')){
    return `<span class="badge badge-slate">SEM DUE</span>`;
  }
  if(col.type==='date') return fmtDate(v);
  if(col.type==='number') return v===''||v===null||v===undefined? '—' : fmtNum(v);
  if(col.type==='moeda'){
    if(v===''||v===null||v===undefined) return '—';
    const simbolo = col.moedaPorEmpresa ? (row && row.empresa==='NEXUS' ? 'US$' : 'R$') : (col.moedaSimbolo || 'R$');
    return `<span class="mono">${simbolo} ${fmtMoedaMascara(Number(v).toFixed(2))}</span>`;
  }
  if(col.type==='moedaOuSemDue'){
    if(row && row[col.key+'SemDue']) return `<span class="badge badge-slate">SEM DUE</span>`;
    if(v===''||v===null||v===undefined) return '—';
    return `<span class="mono">${col.moedaSimbolo||''} ${fmtMoedaMascara(Number(v).toFixed(2))}</span>`;
  }
  if(col.type==='clienteSelect') return esc(clienteNome(v));
  if(col.badgeCor && v) return `<span class="badge ${col.badgeCor(v)}">${esc(v)}</span>`;
  if(col.type==='contaBancariaSelect'){
    if(!v) return '—';
    const c = state.contasBancarias.find(x=>x.id===v);
    return c ? esc(c.nome) : '—';
  }
  if(v===''||v===null||v===undefined) return '—';
  return esc(v);
}

const TABLE_DEFS = {
  clientes: {
    titulo:'Cliente', subtitulo:'Cadastre novos clientes aqui. Eles aparecem automaticamente nos dropdowns de Processos e na tabela do Dashboard.',
    colunas:[
      {key:'nome', label:'Cliente (Nome)', type:'text', obrigatorio:true},
      {key:'pais', label:'País / Região', type:'text'},
      {key:'tipoOperacao', label:'Tipo de Operação', type:'text'},
      {key:'vendedor', label:'Vendedor Responsável', type:'text'},
      {key:'obs', label:'Observações', type:'textarea'},
    ]
  },
  processos: {
    titulo:'Processo', subtitulo:'Cadastro de processos. Duplo clique na linha abre para editar. Linha em amarelo = sem Data de Embarque. Valor Câmbio fica vermelho quando vazio (processo em Fechar Câmbio) — exceto se Valor CH estiver marcado como SEM DUE. Status Recebimento fica vermelho enquanto não for "Recebido Total".',
    primeiraColunaFixa: true, filtravel: true, dblClickEdit: true, anoDe: r => anoDoProcesso(r),
    linhaClass: r => !r.dataEmbarque ? 'row-warn' : '',
    colunas:[
      {key:'numero', label:'Nº Processo', type:'text', obrigatorio:true},
      {key:'clienteId', label:'Cliente', type:'clienteSelect', obrigatorio:true},
      {key:'descricao', label:'Descrição', type:'text'},
      {key:'dataAbertura', label:'Data Abertura', type:'date'},
      {key:'dataEmbarque', label:'Data Embarque', type:'date', filtroVazio:true},
      {key:'moeda', label:'Moeda', type:'select', options:MOEDAS_PROC},
      {key:'valorNexus', label:'Valor NEXUS (US$)', type:'moeda', moedaSimbolo:'US$'},
      {key:'valorMoeda', label:'Valor CH', type:'moedaOuSemDue', moedaSimbolo:'US$'},
      {key:'valorCambio', label:'Valor Câmbio (R$)', type:'moeda', moedaSimbolo:'R$', filtroVazio:true,
        alertaSe: r => !r.valorMoedaSemDue && (r.valorCambio===null||r.valorCambio===undefined||r.valorCambio==='')},
      {key:'dataFechCambio', label:'Data Fech. Câmbio', type:'date'},
      {key:'statusRecebimento', label:'Status Recebimento', type:'select', options:STATUS_RECEBIMENTO_PROC,
        alertaSe: r => r.statusRecebimento!=='Recebido Total'},
      {key:'dataRecebimento', label:'Data Recebimento', type:'date'},
    ]
  },
  despesas: {
    titulo:'Despesa', subtitulo:'Lance despesas assim que surgirem. Saldo e status ficam vinculados ao processo.',
    colunas:[
      {key:'processoNumero', label:'Nº Processo', type:'processoSelect', placeholderAdm:true},
      {key:'empresa', label:'Empresa', type:'select', options:EMPRESAS},
      {key:'data', label:'Data', type:'date'},
      {key:'fornecedor', label:'Fornecedor', type:'text'},
      {key:'descricao', label:'Descrição', type:'text'},
      {key:'centroCusto', label:'Centro de Custo', type:'select', options:CENTROS_CUSTO},
      {key:'dataVencimento', label:'Data Vencimento', type:'date'},
      {key:'dataPagamento', label:'Data Pagamento', type:'date'},
      {key:'valorPago', label:'Valor Pago (R$)', type:'moeda', moedaSimbolo:'R$'},
      {key:'status', label:'Status', type:'select', options:STATUS_DESPESA},
    ]
  },
  despesasNexus: {
    titulo:'Despesa (NEXUS)', tabelaReal:'despesas', empresaFixa:'NEXUS', filtravel: true, anoDe: r => anoDaDespesa(r),
    subtitulo:'Despesas pagas pela NEXUS (matriz nos EUA). Selecione o processo vinculado ou "ADMINISTRATIVO" para despesas sem processo. A Conta Bancária alimenta o Saldo Bancário do Dashboard.',
    colunas:[
      {key:'processoNumero', label:'Nº Processo / Administrativo', type:'processoSelect', placeholderAdm:true},
      {key:'fornecedor', label:'Fornecedor', type:'text'},
      {key:'descricao', label:'Descrição', type:'text'},
      {key:'centroCusto', label:'Centro de Custo', type:'select', options:CENTROS_CUSTO},
      {key:'contaBancariaId', label:'Conta Bancária', type:'contaBancariaSelect', empresaFiltroFixo:'NEXUS'},
      {key:'dataPagamento', label:'Data Pagamento', type:'date'},
      {key:'valorPago', label:'Valor Pago (US$)', type:'moeda', moedaSimbolo:'US$'},
      {key:'status', label:'Status', type:'select', options:STATUS_DESPESA},
    ]
  },
  despesasCH: {
    titulo:'Despesa (CHALLENGE)', tabelaReal:'despesas', empresaFixa:'CHALLENGE', filtravel: true, anoDe: r => anoDaDespesa(r),
    subtitulo:'Despesas pagas pela CHALLENGE (trading operacional no Brasil). Selecione o processo vinculado ou "ADMINISTRATIVO" para despesas sem processo. A Conta Bancária alimenta o Saldo Bancário do Dashboard.',
    colunas:[
      {key:'processoNumero', label:'Nº Processo / Administrativo', type:'processoSelect', placeholderAdm:true},
      {key:'fornecedor', label:'Fornecedor', type:'text'},
      {key:'descricao', label:'Descrição', type:'text'},
      {key:'centroCusto', label:'Centro de Custo', type:'select', options:CENTROS_CUSTO},
      {key:'contaBancariaId', label:'Conta Bancária', type:'contaBancariaSelect', empresaFiltroFixo:'CHALLENGE'},
      {key:'dataPagamento', label:'Data Pagamento', type:'date'},
      {key:'valorPago', label:'Valor Pago (R$)', type:'moeda', moedaSimbolo:'R$'},
      {key:'status', label:'Status', type:'select', options:STATUS_DESPESA},
    ]
  },
  embarques: {
    titulo:'Embarque', filtravel: true, dblClickEdit: true, primeiraColunaFixa: true,
    valoresPadrao: { empresa:'NEXUS' },
    subtitulo:'Controle de embarques de exportação. Duplo clique na linha abre para editar. Ref NEXUS = Nº do processo (o cliente é preenchido pelo processo se ficar em branco). Linha em amarelo = ETD vencido e ainda não embarcado. ETA em vermelho = prazo de chegada vencido e processo não finalizado. Documentos/pagamentos "Pendente" ficam em vermelho.',
    linhaClass: r => embarqueAtrasadoNoEmbarque(r) ? 'row-warn' : '',
    colunas:[
      {key:'clienteId', label:'Cliente', type:'clienteSelect'},
      {key:'processoNumero', label:'Ref NEXUS', type:'processoSelect', obrigatorio:true},
      {key:'refCliente', label:'Ref Cliente', type:'text'},
      {key:'produto', label:'Produto/Mercadoria', type:'text'},
      {key:'dataAprovacao', label:'Data Aprovação', type:'date'},
      {key:'modal', label:'Modal', type:'select', options:MODAIS_EMBARQUE},
      {key:'cia', label:'CIA', type:'text'},
      {key:'blAwb', label:'BL/AWB', type:'text', filtroVazio:true},
      {key:'transportadora', label:'Transportadora', type:'text'},
      {key:'fornecedor', label:'Fornecedor', type:'text'},
      {key:'incoterm', label:'Incoterm', type:'select', options:INCOTERMS_EMBARQUE},
      {key:'origem', label:'Origem', type:'text'},
      {key:'destino', label:'Destino', type:'text'},
      {key:'etd', label:'ETD', type:'date', filtroVazio:true},
      {key:'eta', label:'ETA', type:'date', filtroVazio:true, alertaSe: r => embarqueEtaVencido(r)},
      {key:'nfEntrada', label:'Nº NF (Entrada)', type:'text', filtroVazio:true},
      {key:'nfExportacao', label:'Nº NF (Exp)', type:'text', filtroVazio:true},
      {key:'du', label:'DU-E', type:'text', filtroVazio:true},
      {key:'arclla', label:'ARCLLA', type:'select', options:STATUS_DOC_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), alertaSe: r => r.arclla==='Pendente'},
      {key:'certificadoOrigem', label:'Certificado de Origem', type:'select', options:STATUS_DOC_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), alertaSe: r => r.certificadoOrigem==='Pendente'},
      {key:'invoicePacking', label:'Invoice/Packing', type:'select', options:STATUS_DOC_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), alertaSe: r => r.invoicePacking==='Pendente'},
      {key:'aprovacaoDocs', label:'Aprovação dos Docs', type:'select', options:STATUS_DOC_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), alertaSe: r => r.aprovacaoDocs==='Pendente'},
      {key:'ordemCompra', label:'Ordem de Compra', type:'select', options:STATUS_DOC_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), alertaSe: r => r.ordemCompra==='Pendente'},
      {key:'pagamentoCliente', label:'Pagamento Cliente', type:'select', options:STATUS_PAGTO_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), alertaSe: r => r.pagamentoCliente==='Pendente'},
      {key:'pagamentoFornecedor', label:'Pagamento Fornecedor', type:'select', options:STATUS_PAGTO_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), alertaSe: r => r.pagamentoFornecedor==='Pendente'},
      {key:'statusEnvio', label:'Status Envio', type:'select', options:STATUS_ENVIO_EMBARQUE, badgeCor: v=>corStatusEmbarque(v), rotuloVazio:'Automático', textoSeVazio: r=>'Automático: '+statusEnvioEfetivo(r)},
      {key:'obs', label:'Observação', type:'textarea'},
    ]
  },
  contasBancarias: {
    titulo:'Conta Bancária', subtitulo:'Cadastre as contas de cada empresa. O Saldo Inicial deve ser o saldo real do extrato numa data de referência — a partir daí o sistema soma os recebimentos e subtrai as despesas lançadas naquela conta, automaticamente.',
    colunas:[
      {key:'empresa', label:'Empresa', type:'select', options:EMPRESAS, obrigatorio:true},
      {key:'nome', label:'Nome do Banco/Conta', type:'text', obrigatorio:true},
      {key:'moeda', label:'Moeda', type:'select', options:['USD','BRL','EUR','GBP'], obrigatorio:true},
      {key:'saldoInicial', label:'Saldo Inicial', type:'moeda', moedaSimbolo:''},
      {key:'saldoInicialData', label:'Data do Saldo Inicial', type:'date'},
    ]
  },
  contasReceber: {
    filtravel: true,
    titulo:'Título a Receber', subtitulo:'Títulos a receber por proforma/embarque. Lance previsto na proforma; baixe com Data de Recebimento. Moedas separadas, sem conversão. Os títulos com "VALOR NEXUS (auto)" na referência são gerados automaticamente pelos Processos pendentes — não precisam ser criados manualmente.',
    colunas:[
      {key:'processoNumero', label:'Nº Processo', type:'processoSelect'},
      {key:'empresa', label:'Empresa', type:'select', options:EMPRESAS},
      {key:'clienteId', label:'Cliente', type:'clienteSelect'},
      {key:'moeda', label:'Moeda', type:'select', options:MOEDAS_CAR},
      {key:'valor', label:'Valor', type:'moeda', moedaSimbolo:'US$', obrigatorio:true},
      {key:'dataRecebimento', label:'Data Recebimento', type:'date'},
    ]
  },
  contasPagar: {
    titulo:'Título a Pagar', subtitulo:'Alimentado automaticamente pelas Despesas (quando o pagamento não é no mesmo dia do lançamento) e pelas Despesas Administrativas em aberto. Quando o status vira "Pago" (ou a data de pagamento é preenchida), o título some daqui — e, se for um lançamento manual (empresa NEXUS ou CHALLENGE), vira automaticamente uma Despesa daquela empresa assim que a Data de Pgto for preenchida.',
    colunas:[
      {key:'processoNumero', label:'Nº Processo', type:'processoSelect', placeholderAdm:true},
      {key:'empresa', label:'Empresa', type:'select', options:EMPRESAS},
      {key:'vencimento', label:'Vencimento', type:'date'},
      {key:'fornecedor', label:'Fornecedor', type:'text', obrigatorio:true},
      {key:'centroCusto', label:'Centro de Custo', type:'select', options:CENTROS_CUSTO},
      {key:'valor', label:'Valor', type:'moeda', moedaPorEmpresa:true, obrigatorio:true},
      {key:'dataPagamento', label:'Data Pgto', type:'date'},
    ]
  },
  despAdm: {
    titulo:'Despesa Administrativa', subtitulo:'Folha, pró-labore, contabilidade e demais despesas fixas. Empresa e Conta Bancária alimentam o Saldo Bancário do Dashboard.',
    colunas:[
      {key:'data', label:'Data', type:'date', obrigatorio:true},
      {key:'empresa', label:'Empresa', type:'select', options:EMPRESAS, obrigatorio:true},
      {key:'categoria', label:'Categoria', type:'select', options:CATEGORIAS_ADM, obrigatorio:true},
      {key:'descricao', label:'Descrição', type:'text'},
      {key:'beneficiario', label:'Beneficiário', type:'text'},
      {key:'valor', label:'Valor (R$)', type:'moeda', moedaSimbolo:'R$', obrigatorio:true},
      {key:'contaBancariaId', label:'Conta Bancária', type:'contaBancariaSelect'},
      {key:'dataPagamento', label:'Data Pgto', type:'date'},
      {key:'valorPago', label:'Valor Pago (R$)', type:'moeda', moedaSimbolo:'R$'},
    ]
  },
  outrasEntradas: {
    titulo:'Outra Entrada', subtitulo:'Entradas de caixa manuais que não vêm de Processos (ex.: aporte, empréstimo).',
    colunas:[
      {key:'data', label:'Data', type:'date', obrigatorio:true},
      {key:'empresa', label:'Empresa', type:'select', options:EMPRESAS},
      {key:'descricao', label:'Descrição', type:'text', obrigatorio:true},
      {key:'valor', label:'Valor (R$)', type:'moeda', moedaSimbolo:'R$', obrigatorio:true},
      {key:'contaBancariaId', label:'Conta Bancária', type:'contaBancariaSelect'},
    ]
  },
};
