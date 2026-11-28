import { GoogleGenerativeAI } from '@google/generative-ai';
import { type AiProvider, DEFAULT_TEMPERATURE } from './types';

export const geminiProvider: AiProvider = {
  async complete({ model, apiKey, prompt }) {
    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel({
      model,
      generationConfig: { temperature: DEFAULT_TEMPERATURE },
    });
    const result = await geminiModel.generateContent(prompt);
    return result.response.text().trim();
  },

  async listModels(apiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.error?.message || `Google Gemini ha restituito l'errore ${response.status}.`
        );
      }
      // Solo i modelli che generano testo: esclude embedding, audio e immagini.
      return data.models
        .filter((model: { supportedGenerationMethods?: string[] }) =>
          model.supportedGenerationMethods?.includes('generateContent')
        )
        .map((model: { name: string }) => model.name.split('/')[1]);
    } catch (error) {
      console.error(error);
      throw error;
    }
  },
};
