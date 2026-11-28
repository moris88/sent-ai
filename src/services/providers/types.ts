export type Provider = 'gemini' | 'openai' | 'anthropic' | 'lmstudio';

// Applicata solo ai provider che la supportano: i modelli di ragionamento OpenAI la rifiutano.
export const DEFAULT_TEMPERATURE = 1;

export type CompletionRequest = {
  model: string;
  apiKey: string;
  prompt: string;
  // Ignorato dai provider che non lo supportano.
  systemPrompt?: string;
};

export type ListModelsOptions = {
  lmStudioUrl?: string;
};

// Contratto comune: ogni provider vive nel proprio file e implementa solo queste due operazioni.
export interface AiProvider {
  // Restituisce il testo generato, già senza spazi iniziali e finali.
  complete(request: CompletionRequest): Promise<string>;
  listModels(apiKey: string, options?: ListModelsOptions): Promise<string[]>;
}
