import { supabase } from './supabase';

let cachedKey: string | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

export const NVIDIA_CHAT_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
export const NVIDIA_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';

export async function getNvidiaApiKey(forceRefresh = false): Promise<string> {
  const envKey = (import.meta.env.VITE_NVIDIA_API_KEY as string) || '';

  if (!forceRefresh && cachedKey && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedKey;
  }

  try {
    const { data, error } = await supabase
      .from('configuracoes_app')
      .select('nvidia_api_key, groq_api_key')
      .eq('id', 'default')
      .maybeSingle();

    if (!error) {
      const dbKey = String((data as any)?.nvidia_api_key || (data as any)?.groq_api_key || '').trim();
      if (dbKey) {
        cachedKey = dbKey;
        cachedAt = Date.now();
        return cachedKey;
      }
    }
  } catch {
    // ignora e usa fallback
  }

  cachedKey = envKey.trim();
  cachedAt = Date.now();
  return cachedKey;
}

export function clearNvidiaApiKeyCache() {
  cachedKey = null;
  cachedAt = 0;
}
