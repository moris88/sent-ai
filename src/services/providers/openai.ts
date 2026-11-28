import OpenAI from 'openai';
import type { AiProvider } from './types';

// La lista OpenAI non indica le capacità: escludiamo per nome le famiglie non testuali.
const NON_CHAT_OPENAI_MODEL =
  /embedding|whisper|tts|dall-e|moderation|transcribe|image|davinci|babbage|realtime/i;

const createClient = (apiKey: string) => new OpenAI({ apiKey, dangerouslyAllowBrowser: true });

export const openaiProvider: AiProvider = {
  async complete({ model, apiKey, prompt }) {
    const completion = await createClient(apiKey).chat.completions.create({
      model,
      messages: [{ role: 'user', content: prompt }],
    });
    return completion.choices[0].message.content?.trim() || '';
  },

  async listModels(apiKey) {
    const res = await createClient(apiKey).models.list();
    return res.data.map((model) => model.id).filter((id) => !NON_CHAT_OPENAI_MODEL.test(id));
  },
};
