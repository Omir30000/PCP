import { supabase } from './supabase';

let cachedKey: string | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

export async function getGroqApiKey(forceRefresh = false): Promise<string> {
  const envKey = (import.meta.env.VITE_GROQ_API_KEY as string) || '';

  if (!forceRefresh && cachedKey && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedKey;
  }

  try {
    const { data, error } = await supabase
      .from('configuracoes_app')
      .select('groq_api_key')
      .eq('id', 'default')
      .maybeSingle();

    if (!error && data?.groq_api_key && String(data.groq_api_key).trim()) {
      cachedKey = String(data.groq_api_key).trim();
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

export function clearGroqApiKeyCache() {
  cachedKey = null;
  cachedAt = 0;
}
