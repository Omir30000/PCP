-- Tabela de configurações (singleton) para chaves/integrações
create table if not exists public.configuracoes_app (
  id text primary key default 'default',
  mistral_api_key text,
  updated_at timestamptz default now(),
  updated_by uuid references auth.users(id)
);

alter table public.configuracoes_app enable row level security;

-- Permitir leitura para usuários autenticados
drop policy if exists "configuracoes_app_select_auth" on public.configuracoes_app;
create policy "configuracoes_app_select_auth"
  on public.configuracoes_app for select
  to authenticated
  using (true);

-- Permitir insert/update para usuários autenticados (ajuste se quiser restringir a admin)
drop policy if exists "configuracoes_app_insert_auth" on public.configuracoes_app;
create policy "configuracoes_app_insert_auth"
  on public.configuracoes_app for insert
  to authenticated
  with check (true);

drop policy if exists "configuracoes_app_update_auth" on public.configuracoes_app;
create policy "configuracoes_app_update_auth"
  on public.configuracoes_app for update
  to authenticated
  using (true)
  with check (true);

-- Inserir linha padrão vazia (opcional)
insert into public.configuracoes_app (id, mistral_api_key)
values ('default', null)
on conflict (id) do nothing;
