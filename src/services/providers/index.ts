import { anthropicProvider } from './anthropic';
import { geminiProvider } from './gemini';
import { lmStudioProvider } from './lmstudio';
import { openaiProvider } from './openai';
import type { AiProvider, Provider } from './types';

export type { AiProvider, Provider } from './types';

// Per aggiungere un provider: nuovo file in questa cartella, estendere `Provider` e registrarlo qui.
const providers: Record<Provider, AiProvider> = {
  gemini: geminiProvider,
  openai: openaiProvider,
  anthropic: anthropicProvider,
  lmstudio: lmStudioProvider,
};

// Gemini è il provider predefinito per valori salvati non riconosciuti.
export const getProvider = (id: Provider): AiProvider => providers[id] ?? geminiProvider;
