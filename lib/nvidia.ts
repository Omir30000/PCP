export const NVIDIA_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

interface ChatOptions {
  temperature?: number;
  max_tokens?: number;
}

export async function chatNvidia(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  const response = await fetch('/api/nvidia-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: NVIDIA_MODEL,
      messages,
      temperature: options.temperature ?? 0.7,
      ...(options.max_tokens ? { max_tokens: options.max_tokens } : {}),
    }),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const msg = data?.error || data?.message || `Erro na API NVIDIA (${response.status})`;
    throw new Error(msg);
  }

  const message = data?.choices?.[0]?.message;
  const content = typeof message?.content === 'string' && message.content.trim()
    ? message.content
    : message?.reasoning_content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('Resposta inválida da API NVIDIA');
  return content;
}
