-- Tabela de configurações (singleton) para chaves/integrações
create table if not exists public.configuracoes_app (
  id text primary key default 'default',
  groq_api_key text,
  updated_at timestamptz default now(),
  updated_by uuid references auth.users(id)
);

-- Migração: se a tabela já existia com mistral_api_key
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='configuracoes_app' and column_name='mistral_api_key'
  ) then
    alter table public.configuracoes_app rename column mistral_api_key to groq_api_key;
  end if;
end $$;

alter table public.configuracoes_app enable row level security;

drop policy if exists "configuracoes_app_select_auth" on public.configuracoes_app;
create policy "configuracoes_app_select_auth"
  on public.configuracoes_app for select
  to authenticated
  using (true);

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

insert into public.configuracoes_app (id, groq_api_key)
values ('default', null)
on conflict (id) do nothing;
