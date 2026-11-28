import { LANGUAGES } from '../types';
import { createPrivacySession, notifyRedactions, withPrivacy } from '../utils/redact';
import { getProvider, type Provider } from './providers';

export type { Provider } from './providers';

// Questo file contiene solo la parte comune ai provider (prompt, privacy, risposte di ripiego):
// le chiamate alle singole API stanno in `./providers/<nome>.ts`.

// Il valore salvato è un id (es. "it"): i prompt ricevono il nome della lingua (es. "Italiano").
const languageName = (id: string): string =>
  LANGUAGES.find((language) => language.id === id)?.label ?? id;

// Il modello risponde in Markdown: l'app lo mostra formattato e lo converte per copia e invio.
const MARKDOWN_OUTPUT_RULE =
  'Format the email as Markdown: use **bold** for emphasis where useful, "-" bullet lists and numbered lists when they help, and plain paragraphs otherwise. Do not wrap the output in a code block.';

// L'oggetto ha un suo pulsante dedicato. I segnaposto (es. [EMAIL_1], [TELEFONO_1]) sono dati reali oscurati
// dall'app: vanno mantenuti identici e usati nel testo come se fossero i valori veri.
const REFINE_EXTRA_RULES =
  'Do NOT write the email subject: output only the body of the email, without any "Subject:" or "Oggetto:" line. The text may contain placeholders in square brackets such as [EMAIL_1] or [TELEFONO_1]: they stand for real data. Never remove, rewrite or comment on them: keep them exactly as written and use them in the email as if they were the real values.';

const completePrompt = (
  provider: Provider,
  apiKey: string,
  model: string,
  prompt: string,
  systemPrompt?: string
): Promise<string> => getProvider(provider).complete({ model, apiKey, prompt, systemPrompt });

type RefineOptions = {
  persona: string;
  tone: string;
  detail: string;
  language: string;
  structure: string;
  keywords?: string;
  generateSubject?: boolean;
  context?: string;
  draft: string;
  provider: Provider;
  apiKey: string;
  model: string;
  prompt?: string;
};

const refineEmailImpl = async (options: RefineOptions): Promise<string> => {
  const { provider, apiKey, model, ...opts } = options;

  const prompt = `
  You are an AI assistant specialized in writing professional emails.

  <persona>${opts.persona}</persona>
  <tone>${opts.tone}</tone>
  <detail>${opts.detail}</detail>
  <language>${languageName(opts.language)}</language>
  <structure>${opts.structure}</structure>
  ${opts.keywords ? `<keywords>${opts.keywords}</keywords>` : ''}

  <context>${opts.context || 'No context provided.'}</context>
  <draft>${opts.draft}</draft>
  ${opts.prompt ? `<additional_prompt>${opts.prompt}</additional_prompt>` : ''}

  ${MARKDOWN_OUTPUT_RULE}
  ${REFINE_EXTRA_RULES}
  Write ONLY the email text in ${languageName(opts.language)}.`;

  console.log(prompt);
  return completePrompt(
    provider,
    apiKey,
    model,
    prompt,
    'You are an AI assistant specialized in writing professional emails.'
  );
};

type WriteEmailOptions = Omit<RefineOptions, 'draft'> & {
  instructions: string;
};

// Scrive l'email da zero partendo dal contesto e dalle indicazioni dell'utente, senza una bozza.
const writeEmailImpl = async (options: WriteEmailOptions): Promise<string> => {
  const { provider, apiKey, model, ...opts } = options;

  const prompt = `
  You are an AI assistant specialized in writing professional emails.
  The user does not have a draft: write the email from scratch, as a reply that fits the conversation context and follows the user's instructions.

  <persona>${opts.persona}</persona>
  <tone>${opts.tone}</tone>
  <detail>${opts.detail}</detail>
  <language>${languageName(opts.language)}</language>
  <structure>${opts.structure}</structure>
  ${opts.keywords ? `<keywords>${opts.keywords}</keywords>` : ''}

  <context>${opts.context || 'No context provided.'}</context>
  <instructions>${opts.instructions}</instructions>
  ${opts.prompt ? `<additional_prompt>${opts.prompt}</additional_prompt>` : ''}

  ${MARKDOWN_OUTPUT_RULE}
  Write ONLY the email text in ${languageName(opts.language)}.`;

  return completePrompt(
    provider,
    apiKey,
    model,
    prompt,
    'You are an AI assistant specialized in writing professional emails.'
  );
};

type QuerySavedEmailsOptions = {
  question: string;
  emails: string;
  provider: Provider;
  apiKey: string;
  model: string;
};

const querySavedEmailsImpl = async (options: QuerySavedEmailsOptions): Promise<string> => {
  const { question, emails, provider, apiKey, model } = options;
  const prompt = `
You are an AI assistant answering questions about the user's saved emails.
Use only the email data provided below. If the answer is not present, say so clearly.
Answer the user's question directly in Italian. Do not write or rewrite an email unless explicitly asked.

<saved_emails>${emails || 'No saved emails.'}</saved_emails>
<question>${question}</question>
`;

  return completePrompt(
    provider,
    apiKey,
    model,
    prompt,
    'You are an AI assistant answering questions about saved emails.'
  );
};

export const getModels = (
  provider: Provider,
  apiKey: string,
  lmStudioUrl?: string
): Promise<string[]> => getProvider(provider).listModels(apiKey, { lmStudioUrl });

const generateTitleImpl = async (
  context: string,
  draft: string,
  provider: Provider,
  apiKey: string,
  model: string
): Promise<string> => {
  const prompt = `
  Analyze the following email context and draft and generate a concise, descriptive title for the conversation.
  Return ONLY the title text, no quotes or additional formatting.
  
  <context>${context || 'No context provided.'}</context>
  <draft>${draft || 'No draft provided.'}</draft>
  `;

  return (await completePrompt(provider, apiKey, model, prompt)) || 'Nuova conversazione';
};

type GenerateSubjectOptions = {
  context: string;
  draft: string;
  result?: string;
  language: string;
  provider: Provider;
  apiKey: string;
  model: string;
};

const generateSubjectImpl = async (options: GenerateSubjectOptions): Promise<string> => {
  const { provider, apiKey, model, context, draft, result, language } = options;

  const prompt = `
  Analyze the following email context and text and generate ONLY a concise, professional email subject line in ${languageName(language)}.
  Return ONLY the subject text, without quotes, prefixes (like "Oggetto:" or "Subject:") or additional formatting.

  <context>${context || 'No context provided.'}</context>
  <draft>${draft || 'No draft provided.'}</draft>
  ${result ? `<refined_email>${result}</refined_email>` : ''}
  `;

  return completePrompt(provider, apiKey, model, prompt);
};

type ReviseEmailOptions = {
  result: string;
  instructions: string;
  language: string;
  provider: Provider;
  apiKey: string;
  model: string;
};

const reviseEmailImpl = async (options: ReviseEmailOptions): Promise<string> => {
  const { provider, apiKey, model, result, instructions, language } = options;

  const prompt = `
  You are an AI assistant specialized in editing professional emails.
  Modify the following email applying ONLY the requested changes, keeping the rest of the meaning and structure intact unless the changes require otherwise.
  Write ONLY the updated email text in ${languageName(language)}, without explanations or notes. ${MARKDOWN_OUTPUT_RULE}

  <email>${result}</email>
  <requested_changes>${instructions}</requested_changes>
  `;

  return (
    (await completePrompt(
      provider,
      apiKey,
      model,
      prompt,
      'You are an AI assistant specialized in editing professional emails.'
    )) || result
  );
};

// Oscuramento dei dati personali e sensibili: i testi inviati al modello sono segnaposto, la risposta viene ripristinata.
export const refineEmail = withPrivacy(refineEmailImpl);
export const writeEmail = withPrivacy(writeEmailImpl);
export const querySavedEmails = withPrivacy(querySavedEmailsImpl);
export const generateSubject = withPrivacy(generateSubjectImpl);
export const reviseEmail = withPrivacy(reviseEmailImpl);

export const generateTitle = async (
  context: string,
  draft: string,
  provider: Provider,
  apiKey: string,
  model: string
): Promise<string> => {
  const session = createPrivacySession();
  const redactedContext = session.redact(context);
  const redactedDraft = session.redact(draft);
  notifyRedactions({
    summary: session.summary(),
    sentFields: [
      { field: 'context', text: redactedContext },
      { field: 'draft', text: redactedDraft },
    ],
  });
  const title = await generateTitleImpl(redactedContext, redactedDraft, provider, apiKey, model);
  return session.restore(title);
};

// Chiamata di prova minima per capire se un modello risponde con la chiave inserita.
export const verifyModel = async (
  provider: Provider,
  apiKey: string,
  model: string
): Promise<string> => {
  const reply = await completePrompt(provider, apiKey, model, 'Rispondi solo con la parola: ok');
  if (!reply) throw new Error('Il modello non ha restituito alcuna risposta.');
  return reply;
};

type ReviewDraftOptions = {
  draft: string;
  subject: string;
  context: string;
  tone: string;
  language: string;
  provider: Provider;
  apiKey: string;
  model: string;
};

// Revisione della bozza: suggerimenti, senza riscrivere l'email.
const reviewDraftImpl = async (options: ReviewDraftOptions): Promise<string> => {
  const { provider, apiKey, model, ...opts } = options;
  const prompt = `
  You are reviewing an email draft before it is sent. Do NOT rewrite the email.
  Reply in ${languageName(opts.language)} with a short Markdown bullet list of at most 6 suggestions, covering only:
  - grammar and spelling mistakes (quote the wrong fragment and give the fix);
  - consistency with the requested tone (${opts.tone}) and with the context: say if a question in the context is not answered;
  - clarity of the request or call to action;
  - a better subject line, if the current one can be improved.
  If there is nothing to improve, reply with a single line saying so.

  <subject>${opts.subject || 'No subject.'}</subject>
  <context>${opts.context || 'No context provided.'}</context>
  <draft>${opts.draft}</draft>`;
  return completePrompt(
    provider,
    apiKey,
    model,
    prompt,
    'You review email drafts and reply in Markdown.'
  );
};

export const reviewDraft = withPrivacy(reviewDraftImpl);
