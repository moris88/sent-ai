import { type AiProvider, DEFAULT_TEMPERATURE } from './types';

const getBaseUrl = (baseUrl?: string) => {
  let url = (
    baseUrl ||
    localStorage.getItem('sentai_lmstudio_url') ||
    'http://localhost:1234/api/v1'
  )
    .trim()
    .replace(/\/$/, '');

  if (url.endsWith('/chat/completions')) {
    url = url.slice(0, -'/chat/completions'.length);
  } else if (url.endsWith('/chat')) {
    url = url.slice(0, -'/chat'.length);
  } else if (url.endsWith('/models')) {
    url = url.slice(0, -'/models'.length);
  }

  url = url.replace(/\/$/, '');

  if (url.endsWith('/v1') && !url.endsWith('/api/v1')) {
    url = `${url.slice(0, -3)}/api/v1`;
  } else if (!url.endsWith('/api/v1')) {
    url = `${url}/api/v1`;
  }

  return url;
};

const getContent = (data: any): string => {
  if (Array.isArray(data?.output)) {
    const msg = data.output.find((o: any) => o?.type === 'message') || data.output[0];
    if (typeof msg?.content === 'string') return msg.content;
    if (typeof msg === 'string') return msg;
  }
  if (typeof data?.output === 'string') return data.output;
  if (data?.choices?.[0]?.message?.content) return data.choices[0].message.content;
  if (typeof data?.content === 'string') return data.content;
  if (typeof data?.response === 'string') return data.response;
  return '';
};

export const lmStudioProvider: AiProvider = {
  async complete({ model, apiKey, prompt, systemPrompt }) {
    const myHeaders = new Headers();
    myHeaders.append('Content-Type', 'application/json');
    if (apiKey) {
      myHeaders.append('Authorization', `Bearer ${apiKey}`);
    }

    const payload: Record<string, any> = {
      model,
      input: prompt,
      temperature: DEFAULT_TEMPERATURE,
    };

    if (systemPrompt) {
      payload.system_prompt = systemPrompt;
    }

    const requestOptions: RequestInit = {
      method: 'POST',
      headers: myHeaders,
      body: JSON.stringify(payload),
      redirect: 'follow',
    };

    const response = await fetch(`${getBaseUrl()}/chat`, requestOptions);
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(
        `LM Studio ha restituito l'errore ${response.status}${errText ? `: ${errText}` : '.'}`
      );
    }

    const data = await response.json();
    return getContent(data).trim();
  },

  async listModels(_apiKey, options) {
    return fetch(`${getBaseUrl(options?.lmStudioUrl)}/models`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data.error?.message || `LM Studio ha restituito l'errore ${response.status}.`
          );
        }
        const modelList = data.data || data.models || data;
        if (Array.isArray(modelList)) {
          return modelList.map((m: any) =>
            typeof m === 'string' ? m : m.id || m.name || m.model_instance_id || String(m)
          );
        }
        return [];
      })
      .catch((error) => {
        throw error instanceof Error ? error : new Error('Impossibile raggiungere LM Studio.');
      });
  },
};
