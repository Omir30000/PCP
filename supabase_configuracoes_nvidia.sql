-- Migração: adiciona chave NVIDIA em configuracoes_app
alter table public.configuracoes_app
  add column if not exists nvidia_api_key text;

-- Opcional: copiar chave Groq existente para NVIDIA (se desejar manter)
-- update public.configuracoes_app set nvidia_api_key = groq_api_key where nvidia_api_key is null and groq_api_key is not null;
