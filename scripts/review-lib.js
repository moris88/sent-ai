// Parte pura di `pnpm review`: parsing degli argomenti e costruzione dei parametri di `git diff`.

// File che non servono alla review: lockfile e artefatti generati, segreti (.env) e l'output stesso.
export const EXCLUDED_PATHS = [
  'pnpm-lock.yaml',
  'coverage',
  'out',
  'dist',
  '**/.env*',
  'REVIEW.MD',
];

export const parseArgs = (argv) => {
  const options = { staged: false, base: null, model: null, skipChecks: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--staged') options.staged = true;
    else if (arg === '--base') options.base = argv[++i];
    else if (arg === '--model') options.model = argv[++i];
    else if (arg === '--skip-checks') options.skipChecks = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else throw new Error(`Opzione sconosciuta: ${arg}`);
  }
  if (options.base === undefined || options.model === undefined) {
    throw new Error('Manca il valore dell’ultima opzione.');
  }
  if (options.staged && options.base) {
    throw new Error('Usa --staged oppure --base, non entrambe.');
  }
  return options;
};

export const buildDiffArgs = ({ staged, base }) => {
  const range = base ? [`${base}...HEAD`] : staged ? ['--staged'] : ['HEAD'];
  const excludes = EXCLUDED_PATHS.map((path) => `:(exclude,glob)${path}`);
  return ['diff', '--no-color', ...range, '--', '.', ...excludes];
};

// Controlli automatici eseguiti prima della review (gli stessi della CI).
export const CHECKS = [
  { name: 'Lint', command: 'pnpm lint' },
  { name: 'Build', command: 'pnpm build' },
  { name: 'Audit', command: 'pnpm audit --audit-level high' },
  { name: 'Test con coverage', command: 'pnpm test:coverage' },
];

const MAX_OUTPUT_LINES = 60;
const ESC = String.fromCharCode(27);
const ANSI_PATTERN = new RegExp(`${ESC}\\[[0-9;?]*[A-Za-z]`, 'g');

export const stripAnsi = (text) => text.replace(ANSI_PATTERN, '');

// Dell'output di un controllo fallito interessano le ultime righe, dove di solito c'è l'errore.
export const tailLines = (text, max = MAX_OUTPUT_LINES) => {
  const lines = text.trim().split('\n');
  return lines.length > max ? ['[...]', ...lines.slice(-max)].join('\n') : lines.join('\n');
};

export const allChecksPassed = (results) => results.every((result) => result.ok);

// Risultato in Markdown, usato sia nel file REVIEW.MD sia nel prompt del modello.
export const formatChecks = (results) =>
  results
    .map(({ name, command, ok, seconds, output, error }) => {
      const line = `- ${ok ? '✅' : '❌'} **${name}** (\`${command}\`, ${seconds.toFixed(1)}s)`;
      if (ok) return line;
      const details = tailLines(error ? `${error}\n${output}` : output) || '(nessun output)';
      return `${line}\n\n\`\`\`text\n${details}\n\`\`\`\n`;
    })
    .join('\n');
