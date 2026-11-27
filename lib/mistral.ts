import { supabase } from './supabase';

let cachedKey: string | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000; // 1 minuto

export async function getMistralApiKey(forceRefresh = false): Promise<string> {
  const envKey = (import.meta.env.VITE_MISTRAL_API_KEY as string) || '';

  if (!forceRefresh && cachedKey && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedKey;
  }

  try {
    const { data, error } = await supabase
      .from('configuracoes_app')
      .select('mistral_api_key')
      .eq('id', 'default')
      .maybeSingle();

    if (!error && data?.mistral_api_key && String(data.mistral_api_key).trim()) {
      cachedKey = String(data.mistral_api_key).trim();
      cachedAt = Date.now();
      return cachedKey;
    }
  } catch {
    // ignore and fallback
  }

  cachedKey = envKey.trim();
  cachedAt = Date.now();
  return cachedKey;
}

export function clearMistralApiKeyCache() {
  cachedKey = null;
  cachedAt = 0;
}
