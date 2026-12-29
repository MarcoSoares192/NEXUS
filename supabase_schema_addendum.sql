-- ============================================================
-- COMPLEMENTO ao supabase_schema.sql
-- Rode isso também no SQL Editor (tabela nova: configuracoes)
-- ============================================================

create table configuracoes (
  id smallint primary key default 1,
  saldo_inicial_ano numeric(14,2) not null default 0,
  constraint singleton check (id = 1)
);
insert into configuracoes (id, saldo_inicial_ano) values (1, 0);

alter table configuracoes enable row level security;
create policy configuracoes_authenticated_all on configuracoes
  for all to authenticated using (true) with check (true);

-- ============================================================
-- Vínculo automático Despesas -> Contas a Pagar
-- ============================================================
alter table contas_pagar add column despesa_id uuid references despesas(id) on delete cascade;
create index idx_cap_despesa on contas_pagar(despesa_id);

alter table contas_pagar add column desp_adm_id uuid references desp_adm(id) on delete cascade;
create index idx_cap_desp_adm on contas_pagar(desp_adm_id);

-- ============================================================
-- Renomear PANGEA -> CHALLENGE (mesma linha/empresa, só troca o código)
-- ============================================================
alter table empresas drop constraint empresas_codigo_check;
alter table empresas add constraint empresas_codigo_check check (codigo in ('NEXUS','CHALLENGE','AXIA'));
update empresas set codigo='CHALLENGE' where codigo='PANGEA';

-- ============================================================
-- Processos: novo campo Valor NEXUS (US$) — alimenta Contas a Receber
-- automaticamente quando o processo está Pendente/Recebido Parcial
-- ============================================================
alter table processos add column valor_nexus numeric(14,2);

-- ============================================================
-- Corrige exclusão de processo gerado a partir de uma cotação:
-- a FK cotacoes.processo_gerado_id não tinha ON DELETE definido
-- (bloqueava a exclusão do processo). Passa a apenas desvincular.
-- ============================================================
alter table cotacoes drop constraint cotacoes_processo_gerado_id_fkey;
alter table cotacoes add constraint cotacoes_processo_gerado_id_fkey
  foreign key (processo_gerado_id) references processos(id) on delete set null;

-- ============================================================
-- Conciliação bancária: contas por empresa + vínculo em cada
-- lançamento que efetivamente movimenta caixa
-- ============================================================
create table contas_bancarias (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid references empresas(id),
  nome text not null,
  moeda text not null default 'USD',
  saldo_inicial numeric(14,2) not null default 0,
  saldo_inicial_data date,
  created_at timestamptz not null default now()
);
alter table contas_bancarias enable row level security;
create policy contas_bancarias_authenticated_all on contas_bancarias
  for all to authenticated using (true) with check (true);

alter table despesas add column conta_bancaria_id uuid references contas_bancarias(id);
alter table contas_receber add column conta_bancaria_id uuid references contas_bancarias(id);
alter table outras_entradas add column conta_bancaria_id uuid references contas_bancarias(id);

alter table desp_adm add column empresa_id uuid references empresas(id);
alter table desp_adm add column conta_bancaria_id uuid references contas_bancarias(id);

-- Contas iniciais (edite o saldo_inicial de cada uma direto na tela "Contas Bancárias" do app)
insert into contas_bancarias (empresa_id, nome, moeda)
  select id, 'HELM BANK', 'USD' from empresas where codigo='NEXUS';
insert into contas_bancarias (empresa_id, nome, moeda)
  select id, 'BB AMÉRICAS', 'USD' from empresas where codigo='NEXUS';
insert into contas_bancarias (empresa_id, nome, moeda)
  select id, 'BANCO DO BRASIL', 'BRL' from empresas where codigo='CHALLENGE';

-- ============================================================
-- Processos: Valor Câmbio manual (substitui o cálculo por Taxa Câmbio)
-- + marcação "SEM DUE" no Valor CH (processo que não vai para a Challenge)
-- ============================================================
alter table processos add column valor_cambio numeric(14,2);
alter table processos add column valor_moeda_sem_due boolean not null default false;

-- Controle de Embarques (exportação)
create table if not exists public.embarques (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid references public.empresas(id),
  cliente_id uuid references public.clientes(id) on delete set null,
  processo_id uuid references public.processos(id) on delete set null,
  ref_cliente text, produto text, data_aprovacao date, modal text, cia text, bl_awb text,
  transportadora text, fornecedor text, incoterm text, origem text, destino text, etd date, eta date,
  nf_entrada text, nf_exportacao text, du text, arclla text, certificado_origem text, invoice_packing text,
  aprovacao_docs text, ordem_compra text, pagamento_cliente text, pagamento_fornecedor text,
  status_envio text, obs text, created_at timestamptz not null default now()
);
alter table public.embarques enable row level security;
create policy embarques_authenticated_all on public.embarques for all to authenticated using (true) with check (true);

-- FINAN do processo (dez/2026): fornecedores por processo + 1 embarque por processo
create table if not exists public.processo_fornecedores (
  id uuid primary key default gen_random_uuid(),
  processo_id uuid not null references public.processos(id) on delete cascade,
  ordem integer not null default 0,
  fornecedor text not null,
  valor numeric,
  status text not null default 'A PAGAR' check (status in ('PAGO','A PAGAR')),
  modo text check (modo in ('PIX','BOLETO')),
  created_at timestamptz not null default now()
);
create index if not exists processo_fornecedores_processo_idx on public.processo_fornecedores(processo_id);
alter table public.processo_fornecedores enable row level security;
create policy processo_fornecedores_authenticated_all on public.processo_fornecedores for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.processo_fornecedores to authenticated;
create unique index if not exists embarques_processo_unico on public.embarques(processo_id);
