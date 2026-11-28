import { describe, expect, it } from 'vitest';
// @ts-expect-error: script Node in JavaScript, senza dichiarazioni di tipo
import {
  allChecksPassed,
  buildDiffArgs,
  CHECKS,
  EXCLUDED_PATHS,
  formatChecks,
  parseArgs,
  stripAnsi,
  tailLines,
} from '../../scripts/review-lib.js';

describe('parseArgs di pnpm review', () => {
  it('usa i valori predefiniti senza opzioni', () => {
    expect(parseArgs([])).toEqual({
      staged: false,
      base: null,
      model: null,
      skipChecks: false,
      help: false,
    });
  });

  it('legge --staged, --base e --model', () => {
    expect(parseArgs(['--staged', '--model', 'm'])).toMatchObject({ staged: true, model: 'm' });
    expect(parseArgs(['--base', 'main'])).toMatchObject({ base: 'main' });
    expect(parseArgs(['--skip-checks']).skipChecks).toBe(true);
    expect(parseArgs(['-h']).help).toBe(true);
  });

  it('rifiuta opzioni sconosciute, valori mancanti e combinazioni incompatibili', () => {
    expect(() => parseArgs(['--foo'])).toThrow('Opzione sconosciuta: --foo');
    expect(() => parseArgs(['--base'])).toThrow('Manca il valore');
    expect(() => parseArgs(['--model'])).toThrow('Manca il valore');
    expect(() => parseArgs(['--staged', '--base', 'main'])).toThrow('non entrambe');
  });
});

describe('buildDiffArgs di pnpm review', () => {
  const sentinel = (args: string[]) => args.slice(args.indexOf('--') + 1);

  it('sceglie l intervallo giusto', () => {
    expect(buildDiffArgs({ staged: false, base: null }).slice(0, 3)).toEqual([
      'diff',
      '--no-color',
      'HEAD',
    ]);
    expect(buildDiffArgs({ staged: true, base: null })[2]).toBe('--staged');
    expect(buildDiffArgs({ staged: false, base: 'main' })[2]).toBe('main...HEAD');
  });

  it('esclude segreti, lockfile e l output della review', () => {
    const excludes = sentinel(buildDiffArgs({ staged: false, base: null }));
    expect(excludes[0]).toBe('.');
    expect(EXCLUDED_PATHS).toEqual(
      expect.arrayContaining(['**/.env*', 'pnpm-lock.yaml', 'REVIEW.MD'])
    );
    expect(excludes).toContain(':(exclude,glob)**/.env*');
    expect(excludes).toContain(':(exclude,glob)REVIEW.MD');
  });
});

describe('controlli automatici di pnpm review', () => {
  const ok = { name: 'Lint', command: 'pnpm lint', ok: true, seconds: 1.234, output: '' };
  const ko = {
    name: 'Build',
    command: 'pnpm build',
    ok: false,
    seconds: 2,
    output: 'riga 1\nerrore TS2322',
  };

  it('esegue lint, build, audit e test con coverage', () => {
    expect(CHECKS.map((check: { command: string }) => check.command)).toEqual([
      'pnpm lint',
      'pnpm build',
      'pnpm audit --audit-level high',
      'pnpm test:coverage',
    ]);
  });

  it('riconosce se tutti i controlli sono passati', () => {
    expect(allChecksPassed([ok])).toBe(true);
    expect(allChecksPassed([ok, ko])).toBe(false);
    expect(allChecksPassed([])).toBe(true);
  });

  it('formatta i risultati e mostra l output solo dei controlli falliti', () => {
    const report = formatChecks([ok, ko]);
    expect(report).toContain('✅ **Lint** (`pnpm lint`, 1.2s)');
    expect(report).toContain('❌ **Build** (`pnpm build`, 2.0s)');
    expect(report).toContain('errore TS2322');
    expect(report).not.toContain('(nessun output)');
    expect(formatChecks([{ ...ko, output: '', error: 'ENOENT' }])).toContain('ENOENT');
    expect(formatChecks([{ ...ko, output: '' }])).toContain('(nessun output)');
  });

  it('toglie i codici colore e tiene solo le ultime righe', () => {
    expect(stripAnsi('\u001b[31mrosso\u001b[0m')).toBe('rosso');
    const lines = Array.from({ length: 100 }, (_, i) => `r${i}`).join('\n');
    const tail = tailLines(lines, 3);
    expect(tail).toBe('[...]\nr97\nr98\nr99');
    expect(tailLines('breve', 3)).toBe('breve');
  });
});
