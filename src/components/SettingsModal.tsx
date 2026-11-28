import { ClipboardPaste, Download, Eye, EyeOff, X } from 'lucide-react';
import React from 'react';
import { getModels, verifyModel } from '../services/ai';
import { saveForbiddenTerms } from '../utils/draftChecks';
import { ThemeSettings } from './ThemeSettings';

export const SettingsModal = ({
  isOpen,
  onClose,
  apiKey,
  setApiKey,
  modelName,
  setModelName,
  provider,
  setProvider,
  lmStudioUrl,
  setLmStudioUrl,
  onAiError,
  onSave,
  additionalPrompt,
  setAdditionalPrompt,
}: any) => {
  const [availableModels, setAvailableModels] = React.useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = React.useState(false);
  const [showApiKey, setShowApiKey] = React.useState(false);

  const handlePasteApiKey = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setApiKey(text.trim());
      }
    } catch (err) {
      console.error('Impossibile leggere dagli appunti', err);
    }
  };

  React.useEffect(() => {
    const isSupportedProvider =
      provider === 'gemini' || provider === 'openai' || provider === 'anthropic';
    if (!isOpen || provider === 'lmstudio' || !isSupportedProvider || !apiKey) {
      setAvailableModels([]);
      return;
    }
    setIsLoadingModels(true);
    getModels(provider, apiKey, lmStudioUrl)
      .then(setAvailableModels)
      .catch((error) => {
        setAvailableModels([]);
        onAiError(error instanceof Error ? error.message : 'Impossibile caricare i modelli AI.');
      })
      .finally(() => setIsLoadingModels(false));
  }, [isOpen, provider, apiKey, lmStudioUrl, onAiError]);

  const options = availableModels.map((model) => (
    <option key={model} value={model}>
      {model}
    </option>
  ));

  const [verifyState, setVerifyState] = React.useState<{
    status: 'idle' | 'loading' | 'ok' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });

  // Il risultato della verifica vale solo per modello, provider e chiave correnti.
  React.useEffect(() => {
    setVerifyState({ status: 'idle', message: '' });
  }, [provider, modelName, apiKey]);

  const handleVerify = async () => {
    setVerifyState({ status: 'loading', message: '' });
    try {
      await verifyModel(provider, apiKey, modelName);
      setVerifyState({ status: 'ok', message: 'Il modello risponde correttamente.' });
    } catch (error) {
      setVerifyState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Il modello non risponde.',
      });
    }
  };

  const [forbiddenTerms, setForbiddenTerms] = React.useState(
    () => localStorage.getItem('sentai_forbidden_terms') ?? ''
  );

  const requiresApiKey = provider !== 'lmstudio';

  return (
    isOpen && (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-6 space-y-4 animate-in zoom-in-95 duration-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold dark:text-white">Impostazioni</h2>
            <button
              className="cursor-pointer text-slate-400 hover:text-slate-600 dark:text-slate-300"
              type="button"
              onClick={onClose}
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="provider-ai"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Provider AI
              </label>
              <select
                id="provider-ai"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              >
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic (Claude)</option>
                <option value="lmstudio">LM Studio (locale)</option>
              </select>
            </div>
            {provider === 'lmstudio' && (
              <div>
                <label
                  htmlFor="lmstudio-url"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
                >
                  URL LM Studio
                </label>
                <input
                  id="lmstudio-url"
                  type="url"
                  value={lmStudioUrl}
                  onChange={(e) => setLmStudioUrl(e.target.value)}
                  placeholder="http://localhost:1234/api/v1"
                  className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
                />
              </div>
            )}
            <div>
              <label
                htmlFor="api-key"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                API Key {provider === 'lmstudio' && '(opzionale)'}
              </label>
              <div className="relative">
                <input
                  id="api-key"
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Incolla qui la tua API Key..."
                  className="w-full p-3 pr-20 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center space-x-1.5 text-slate-400">
                  <button
                    type="button"
                    onClick={handlePasteApiKey}
                    className="hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
                    title="Incolla dagli appunti"
                  >
                    <ClipboardPaste className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
                    title={showApiKey ? 'Nascondi API Key' : 'Mostra API Key'}
                  >
                    {showApiKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
            </div>
            <div>
              <label
                htmlFor="model-name"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Modello
              </label>
              <input
                id="model-name"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                list="available-models"
                placeholder={
                  isLoadingModels ? 'Caricamento modelli...' : 'Scrivi o seleziona un modello'
                }
                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              />
              <datalist id="available-models">{options}</datalist>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={
                    !modelName.trim() ||
                    verifyState.status === 'loading' ||
                    (requiresApiKey && !apiKey.trim())
                  }
                  className="cursor-pointer rounded-lg border border-primary-200 bg-primary-100 px-3 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-primary-700 dark:bg-primary-900/50 dark:text-primary-300 dark:hover:bg-primary-800"
                >
                  {verifyState.status === 'loading' ? 'Verifica in corso...' : 'Verifica modello'}
                </button>
                {verifyState.status === 'ok' && (
                  <span className="text-xs font-semibold text-green-700 dark:text-green-400">
                    {verifyState.message}
                  </span>
                )}
                {verifyState.status === 'error' && (
                  <span className="text-xs font-semibold text-red-700 dark:text-red-400">
                    {verifyState.message}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {provider === 'lmstudio'
                  ? 'Inserisci manualmente il nome del modello caricato su LM Studio (es. google/gemma-4-e4b).'
                  : requiresApiKey && availableModels.length === 0
                    ? 'Inserisci la API key per caricare i modelli, oppure scrivi il modello manualmente.'
                    : 'Puoi selezionare un modello dall’elenco o inserirlo manualmente.'}
              </p>
            </div>
            <div>
              <label
                htmlFor="additional-prompt"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Prompt Aggiuntivo
              </label>
              <textarea
                id="additional-prompt"
                value={additionalPrompt}
                onChange={(e) => setAdditionalPrompt(e.target.value)}
                placeholder="Istruzioni aggiuntive per l'AI per la raffinazione del testo dell'email..."
                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary-500 dark:text-white h-24"
              />
            </div>
            <div>
              <label
                htmlFor="forbidden-terms"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
              >
                Termini da evitare
              </label>
              <input
                id="forbidden-terms"
                value={forbiddenTerms}
                onChange={(e) => {
                  setForbiddenTerms(e.target.value);
                  saveForbiddenTerms(e.target.value);
                }}
                placeholder="es: urgentissimo, garantito, gratis"
                className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-primary-500 dark:text-white"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Separali con una virgola: il controllo bozza ti avvisa se compaiono. Si salvano
                subito.
              </p>
            </div>
            <ThemeSettings />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Le credenziali vengono salvate solo nel tuo browser/pc.
            </p>
            {import.meta.env.VITE_APP !== 'desktop' && (
              <a
                href="https://github.com/moris88/sent-ai/releases"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-primary-500 transition-colors"
              >
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Versione desktop
                </span>
                <span className="flex items-center gap-1 text-sm font-semibold text-primary-600 dark:text-primary-400">
                  <Download className="w-4 h-4" /> Scarica
                </span>
              </a>
            )}
          </div>
          <button
            className="cursor-pointer w-full bg-primary-600 text-white font-bold py-3 rounded-lg hover:bg-primary-800 transition-colors"
            type="button"
            onClick={onSave}
          >
            Salva Impostazioni
          </button>
          <footer className="mx-auto max-w-7xl px-4 py-2 text-center text-slate-400 text-sm sm:px-6 lg:px-8 dark:text-slate-500">
            <p>
              © 2026 SentAI - Powered by{' '}
              <a
                href="https://www.mauriziotolomeo.it"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-primary-600 hover:underline dark:text-primary-400"
              >
                Maurizio Tolomeo
              </a>
            </p>
          </footer>
        </div>
      </div>
    )
  );
};
