import type { AiProvider } from './types';

const API_URL = 'https://api.anthropic.com/v1';
const API_VERSION = '2023-06-01';
// L'API Anthropic richiede un tetto esplicito ai token generati.
const MAX_TOKENS = 4096;

const buildHeaders = (apiKey: string): Record<string, string> => ({
  'x-api-key': apiKey,
  'anthropic-version': API_VERSION,
  // Necessaria per chiamare l'API direttamente dal client: la chiave resta sul dispositivo dell'utente.
  'anthropic-dangerous-direct-browser-access': 'true',
  'content-type': 'application/json',
});

const getErrorMessage = async (response: Response): Promise<string> => {
  const data: { error?: { message?: string } } | null = await response.json().catch(() => null);
  return data?.error?.message || `Anthropic ha restituito l'errore ${response.status}.`;
};

export const anthropicProvider: AiProvider = {
  async complete({ model, apiKey, prompt, systemPrompt }) {
    const response = await fetch(`${API_URL}/messages`, {
      method: 'POST',
      headers: buildHeaders(apiKey),
      body: JSON.stringify({
        model,
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'user', content: prompt }],
        ...(systemPrompt ? { system: systemPrompt } : {}),
      }),
    });
    if (!response.ok) throw new Error(await getErrorMessage(response));

    const data: { content?: { type: string; text?: string }[] } = await response.json();
    return (data.content ?? [])
      .filter((block) => block.type === 'text')
      .map((block) => block.text ?? '')
      .join('')
      .trim();
  },

  async listModels(apiKey) {
    const response = await fetch(`${API_URL}/models?limit=1000`, {
      headers: buildHeaders(apiKey),
    });
    if (!response.ok) throw new Error(await getErrorMessage(response));

    const data: { data?: { id: string }[] } = await response.json();
    return (data.data ?? []).map((model) => model.id);
  },
};
