// ============================================================
// CONEXÃO SUPABASE + CAMADA DE DADOS (DAL)
// Substitui o antigo localStorage. Toda leitura/escrita passa por aqui.
// ============================================================

// >>> PREENCHA com Project Settings > API do seu projeto Supabase <<<
const SUPABASE_URL = 'https://whfilqkdfgdemctuqtbq.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndoZmlscWtkZmdkZW1jdHVxdGJxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQyNDM2NDYsImV4cCI6MjA5OTgxOTY0Nn0.lRWqk-q5jn-S0CtmNjihS93Jm2_ACdhH_tzNSVEWnnM';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ---------- referência local empresa(codigo) <-> empresa_id (uuid) ----------
let EMPRESA_ID_POR_CODIGO = {};
let EMPRESA_CODIGO_POR_ID = {};
function empresaIdDe(codigo){ return codigo ? (EMPRESA_ID_POR_CODIGO[codigo] || null) : null; }
function empresaCodigoDe(id){ return id ? (EMPRESA_CODIGO_POR_ID[id] || '') : ''; }

// ---------- helpers de tipo ----------
function dOrNull(v){ return (v===''||v===undefined) ? null : v; }
function nOrNull(v){ return (v===''||v===undefined||v===null) ? null : Number(v); }

// processos: numero (chave usada na UI) <-> id (chave usada no banco)
function processoIdDe(numero){ const p = state.processos.find(x=>x.numero===numero); return p ? p.id : null; }
function processoNumeroDe(id){ const p = state.processos.find(x=>x.id===id); return p ? p.numero : null; }

// ---------- mapeamento camelCase (app) <-> snake_case (banco) por tabela ----------
const TABLE_MAP = {
  clientes: {
    db: 'clientes',
    toDb: (o) => ({ nome:o.nome, pais:o.pais, tipo_operacao:o.tipoOperacao, vendedor:o.vendedor, obs:o.obs }),
    fromDb: (r) => ({ id:r.id, nome:r.nome, pais:r.pais, tipoOperacao:r.tipo_operacao, vendedor:r.vendedor, obs:r.obs }),
  },
  processos: {
    db: 'processos',
    toDb: (o) => ({
      numero:o.numero, empresa_id: empresaIdDe(o.empresa || 'NEXUS'), cliente_id: o.clienteId || null,
      descricao:o.descricao, data_abertura: dOrNull(o.dataAbertura),
      data_embarque: dOrNull(o.dataEmbarque), moeda: dOrNull(o.moeda), valor_moeda: nOrNull(o.valorMoeda),
      valor_moeda_sem_due: !!o.valorMoedaSemDue, valor_cambio: nOrNull(o.valorCambio), data_fech_cambio: dOrNull(o.dataFechCambio),
      valor_nexus: nOrNull(o.valorNexus), data_recebimento: dOrNull(o.dataRecebimento),
      status_recebimento: dOrNull(o.statusRecebimento), obs:o.obs,
    }),
    fromDb: (r) => ({
      id:r.id, numero:r.numero, empresa: empresaCodigoDe(r.empresa_id), clienteId:r.cliente_id,
      descricao:r.descricao, dataAbertura:r.data_abertura, dataEmbarque:r.data_embarque,
      moeda:r.moeda, valorMoeda:r.valor_moeda, valorMoedaSemDue:r.valor_moeda_sem_due, valorCambio:r.valor_cambio, dataFechCambio:r.data_fech_cambio,
      valorNexus:r.valor_nexus, dataRecebimento:r.data_recebimento,
      statusRecebimento:r.status_recebimento, obs:r.obs,
    }),
  },
  despesas: {
    db: 'despesas', processoRefKey: 'processoNumero',
    toDb: (o) => ({
      empresa_id: empresaIdDe(o.empresa), data: dOrNull(o.data), fornecedor:o.fornecedor, descricao:o.descricao,
      centro_custo: dOrNull(o.centroCusto), data_vencimento: dOrNull(o.dataVencimento), data_pagamento: dOrNull(o.dataPagamento),
      valor_pago: nOrNull(o.valorPago), status: dOrNull(o.status), conta_bancaria_id: o.contaBancariaId || null,
    }),
    fromDb: (r) => ({
      id:r.id, processoNumero: processoNumeroDe(r.processo_id), empresa: empresaCodigoDe(r.empresa_id),
      data:r.data, fornecedor:r.fornecedor, descricao:r.descricao, centroCusto:r.centro_custo,
      dataVencimento:r.data_vencimento, dataPagamento:r.data_pagamento, valorPago:r.valor_pago, status:r.status,
      contaBancariaId:r.conta_bancaria_id,
    }),
  },
  contasReceber: {
    db: 'contas_receber', processoRefKey: 'processoNumero',
    toDb: (o) => ({
      empresa_id: empresaIdDe(o.empresa), cliente_id: o.clienteId || null, ref:o.ref, moeda: dOrNull(o.moeda),
      valor: nOrNull(o.valor), vencimento: dOrNull(o.vencimento), data_recebimento: dOrNull(o.dataRecebimento),
      valor_recebido: nOrNull(o.valorRecebido), conta_bancaria_id: o.contaBancariaId || null,
    }),
    fromDb: (r) => ({
      id:r.id, processoNumero: processoNumeroDe(r.processo_id), empresa: empresaCodigoDe(r.empresa_id),
      clienteId:r.cliente_id, ref:r.ref, moeda:r.moeda, valor:r.valor, vencimento:r.vencimento,
      dataRecebimento:r.data_recebimento, valorRecebido:r.valor_recebido, contaBancariaId:r.conta_bancaria_id,
    }),
  },
  contasPagar: {
    db: 'contas_pagar', processoRefKey: 'processoNumero',
    toDb: (o) => ({
      empresa_id: empresaIdDe(o.empresa), vencimento: dOrNull(o.vencimento), fornecedor:o.fornecedor,
      centro_custo: dOrNull(o.centroCusto), valor: nOrNull(o.valor), data_pagamento: dOrNull(o.dataPagamento),
    }),
    fromDb: (r) => ({
      id:r.id, processoNumero: processoNumeroDe(r.processo_id), empresa: empresaCodigoDe(r.empresa_id),
      vencimento:r.vencimento, fornecedor:r.fornecedor, centroCusto:r.centro_custo, valor:r.valor,
      dataPagamento:r.data_pagamento, despesaId:r.despesa_id, despAdmId:r.desp_adm_id,
    }),
  },
  despAdm: {
    db: 'desp_adm',
    toDb: (o) => ({
      data: dOrNull(o.data), categoria:o.categoria, descricao:o.descricao, beneficiario:o.beneficiario,
      valor: nOrNull(o.valor), data_pagamento: dOrNull(o.dataPagamento), valor_pago: nOrNull(o.valorPago),
      empresa_id: empresaIdDe(o.empresa), conta_bancaria_id: o.contaBancariaId || null,
    }),
    fromDb: (r) => ({
      id:r.id, data:r.data, categoria:r.categoria, descricao:r.descricao, beneficiario:r.beneficiario,
      valor:r.valor, dataPagamento:r.data_pagamento, valorPago:r.valor_pago,
      empresa: empresaCodigoDe(r.empresa_id), contaBancariaId:r.conta_bancaria_id,
    }),
  },
  outrasEntradas: {
    db: 'outras_entradas',
    toDb: (o) => ({ data: dOrNull(o.data), empresa_id: empresaIdDe(o.empresa), descricao:o.descricao, valor: nOrNull(o.valor), conta_bancaria_id: o.contaBancariaId || null }),
    fromDb: (r) => ({ id:r.id, data:r.data, empresa: empresaCodigoDe(r.empresa_id), descricao:r.descricao, valor:r.valor, contaBancariaId:r.conta_bancaria_id }),
  },
  embarques: {
    db: 'embarques', processoRefKey: 'processoNumero',
    toDb: (o) => {
      const proc = state.processos.find(x=>x.numero===o.processoNumero);
      return {
        empresa_id: empresaIdDe(o.empresa || 'NEXUS'), cliente_id: o.clienteId || (proc && proc.clienteId) || null,
        ref_cliente:o.refCliente, produto:o.produto, data_aprovacao: dOrNull(o.dataAprovacao), modal: dOrNull(o.modal),
        cia:o.cia, bl_awb:o.blAwb, transportadora:o.transportadora, fornecedor:o.fornecedor, incoterm: dOrNull(o.incoterm),
        origem:o.origem, destino:o.destino, etd: dOrNull(o.etd), eta: dOrNull(o.eta),
        nf_entrada:o.nfEntrada, nf_exportacao:o.nfExportacao, du:o.du, arclla: dOrNull(o.arclla),
        certificado_origem: dOrNull(o.certificadoOrigem), invoice_packing: dOrNull(o.invoicePacking),
        aprovacao_docs: dOrNull(o.aprovacaoDocs), ordem_compra: dOrNull(o.ordemCompra),
        pagamento_cliente: dOrNull(o.pagamentoCliente), pagamento_fornecedor: dOrNull(o.pagamentoFornecedor),
        status_envio: dOrNull(o.statusEnvio), obs:o.obs,
      };
    },
    fromDb: (r) => ({
      id:r.id, empresa: empresaCodigoDe(r.empresa_id), clienteId:r.cliente_id, processoNumero: processoNumeroDe(r.processo_id),
      refCliente:r.ref_cliente, produto:r.produto, dataAprovacao:r.data_aprovacao, modal:r.modal, cia:r.cia, blAwb:r.bl_awb,
      transportadora:r.transportadora, fornecedor:r.fornecedor, incoterm:r.incoterm, origem:r.origem, destino:r.destino,
      etd:r.etd, eta:r.eta, nfEntrada:r.nf_entrada, nfExportacao:r.nf_exportacao, du:r.du, arclla:r.arclla,
      certificadoOrigem:r.certificado_origem, invoicePacking:r.invoice_packing, aprovacaoDocs:r.aprovacao_docs,
      ordemCompra:r.ordem_compra, pagamentoCliente:r.pagamento_cliente, pagamentoFornecedor:r.pagamento_fornecedor,
      statusEnvio:r.status_envio, obs:r.obs,
    }),
  },
  processoFornecedores: {
    db: 'processo_fornecedores',
    toDb: (o) => ({ processo_id:o.processoId, ordem:o.ordem||0, fornecedor:o.fornecedor, valor: nOrNull(o.valor), status:o.status, modo: dOrNull(o.modo) }),
    fromDb: (r) => ({ id:r.id, processoId:r.processo_id, ordem:r.ordem, fornecedor:r.fornecedor, valor:r.valor, status:r.status, modo:r.modo }),
  },
  contasBancarias: {
    db: 'contas_bancarias',
    toDb: (o) => ({ empresa_id: empresaIdDe(o.empresa), nome:o.nome, moeda:o.moeda, saldo_inicial: nOrNull(o.saldoInicial)||0, saldo_inicial_data: dOrNull(o.saldoInicialData) }),
    fromDb: (r) => ({ id:r.id, empresa: empresaCodigoDe(r.empresa_id), nome:r.nome, moeda:r.moeda, saldoInicial:r.saldo_inicial, saldoInicialData:r.saldo_inicial_data }),
  },
};

// ---------- DAL genérico usado pelo motor de CRUD (04-crud.js) ----------
async function dbInserir(tabela, objApp){
  const map = TABLE_MAP[tabela];
  const row = map.toDb(objApp);
  if(map.processoRefKey) row.processo_id = processoIdDe(objApp[map.processoRefKey]);
  const { data, error } = await sb.from(map.db).insert(row).select().single();
  if(error) throw error;
  return map.fromDb(data);
}
async function dbAtualizar(tabela, id, objApp){
  const map = TABLE_MAP[tabela];
  const row = map.toDb(objApp);
  if(map.processoRefKey) row.processo_id = processoIdDe(objApp[map.processoRefKey]);
  const { data, error } = await sb.from(map.db).update(row).eq('id', id).select().single();
  if(error) throw error;
  return map.fromDb(data);
}
async function dbExcluir(tabela, id){
  const map = TABLE_MAP[tabela];
  const { error } = await sb.from(map.db).delete().eq('id', id);
  if(error) throw error;
}
async function dbListar(tabela){
  const map = TABLE_MAP[tabela];
  const { data, error } = await sb.from(map.db).select('*').order('created_at', { ascending:true });
  if(error) throw error;
  return data.map(map.fromDb);
}

// ---------- Regra: Despesas alimenta Contas a Pagar automaticamente ----------
// Se a despesa não é paga no mesmo dia (dataPagamento vazia ou diferente da data
// de lançamento) e ainda não está com status "Pago", ela precisa aparecer em
// Contas a Pagar. Quando o status vira "Pago" (ou é paga no mesmo dia), o
// registro espelhado é removido de Contas a Pagar automaticamente.
async function sincronizarContaAPagarDaDespesa(despesa){
  const precisaCAP = despesa.status !== 'Pago' && (!despesa.dataPagamento || despesa.dataPagamento !== despesa.data);
  const { data: existente } = await sb.from('contas_pagar').select('*').eq('despesa_id', despesa.id).maybeSingle();
  if(precisaCAP){
    const row = {
      despesa_id: despesa.id, empresa_id: empresaIdDe(despesa.empresa), processo_id: processoIdDe(despesa.processoNumero),
      vencimento: dOrNull(despesa.dataVencimento), fornecedor: despesa.fornecedor, centro_custo: dOrNull(despesa.centroCusto),
      valor: nOrNull(despesa.valorPago) || 0, data_pagamento: dOrNull(despesa.dataPagamento),
    };
    if(existente) await sb.from('contas_pagar').update(row).eq('id', existente.id);
    else await sb.from('contas_pagar').insert(row);
  } else if(existente){
    await sb.from('contas_pagar').delete().eq('id', existente.id);
  }
}

// Despesas Administrativas: "pendente" = ainda sem data de pagamento preenchida.
async function sincronizarContaAPagarDoDespAdm(despAdm){
  const precisaCAP = !despAdm.dataPagamento;
  const { data: existente } = await sb.from('contas_pagar').select('*').eq('desp_adm_id', despAdm.id).maybeSingle();
  if(precisaCAP){
    const row = {
      desp_adm_id: despAdm.id, empresa_id: empresaIdDe(despAdm.empresa) || null, processo_id: null,
      vencimento: dOrNull(despAdm.data), fornecedor: despAdm.beneficiario || despAdm.categoria,
      centro_custo: 'DESPESA ADMINISTRATIVA', valor: nOrNull(despAdm.valor) || 0, data_pagamento: null,
    };
    if(existente) await sb.from('contas_pagar').update(row).eq('id', existente.id);
    else await sb.from('contas_pagar').insert(row);
  } else if(existente){
    await sb.from('contas_pagar').delete().eq('id', existente.id);
  }
}

// Roda no boot: garante que Contas a Pagar reflita o estado atual de Despesas e
// Despesas Administrativas, mesmo para registros lançados fora do app (ex.: via SQL Editor).
async function reconciliarContasAPagar(){
  for(const d of state.despesas) await sincronizarContaAPagarDaDespesa(d);
  for(const da of state.despAdm) await sincronizarContaAPagarDoDespAdm(da);
  state.contasPagar = await dbListar('contasPagar');
}

async function reconciliarContasAReceber(){
  for(const p of state.processos) await sincronizarContaAReceberDoProcesso(p);
  state.contasReceber = await dbListar('contasReceber');
}

// Processo pendente/parcial: o Valor NEXUS aparece automaticamente em Contas a Receber
// (título "VALOR NEXUS (auto)"). Some sozinho quando o processo é dado como recebido.
async function sincronizarContaAReceberDoProcesso(p){
  const valorParaCAR = p.valorNexus || p.valorMoeda || 0;
  // Entra em Contas a Receber tudo que NÃO for "Recebido Total" ou que estiver sem Data de Recebimento.
  const precisaCAR = (p.statusRecebimento!=='Recebido Total') || !p.dataRecebimento;
  const { data: existente } = await sb.from('contas_receber').select('*').eq('processo_id', p.id).eq('ref','VALOR NEXUS (auto)').maybeSingle();
  if(precisaCAR){
    const row = {
      processo_id: p.id, empresa_id: empresaIdDe('NEXUS'), cliente_id: p.clienteId || null,
      ref: 'VALOR NEXUS (auto)', moeda: 'USD', valor: nOrNull(valorParaCAR) || 0,
      vencimento: dOrNull(p.dataEmbarque),
    };
    if(existente) await sb.from('contas_receber').update(row).eq('id', existente.id);
    else await sb.from('contas_receber').insert(row);
  } else if(existente){
    await sb.from('contas_receber').delete().eq('id', existente.id);
  }
}

// Contas a Pagar lançada manualmente (sem despesa_id/desp_adm_id): ao preencher a Data
// de Pgto, vira automaticamente uma Despesa da empresa selecionada e some daqui.
async function sincronizarDespesaDaContaPagar(cap){
  if(cap.despesaId || cap.despAdmId) return; // já é espelho automático de outra tela — não mexe
  if(!cap.dataPagamento) return;
  const despesaCriada = await dbInserir('despesas', {
    processoNumero: cap.processoNumero || '', empresa: cap.empresa, data: cap.dataPagamento,
    fornecedor: cap.fornecedor, descricao: '', centroCusto: cap.centroCusto,
    dataVencimento: cap.vencimento || '', dataPagamento: cap.dataPagamento, valorPago: cap.valor, status: 'Pago',
  });
  state.despesas.push(despesaCriada);
  await sb.from('contas_pagar').delete().eq('id', cap.id);
  state.contasPagar = state.contasPagar.filter(r=>r.id!==cap.id);
}
