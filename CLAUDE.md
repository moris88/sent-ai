# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

SentAI is an AI email-writing assistant (React 19 + TypeScript + Tailwind 4 + Vite) that ships as both a web app (PWA) and an Electron desktop app from the same `src/` code. UI text and code comments are in Italian.

## Commands (pnpm)

- `pnpm dev` — reads `.env` and runs `scripts/start.js`, which launches `dev:web` (Vite on :3000) or `dev:electron` depending on `VITE_APP` (`web` | `desktop`).
- `pnpm dev:web` / `pnpm dev:electron` — run a target directly.
- `pnpm lint` — Biome check on `./src` (config in `biome.json`).
- `pnpm review` — esegue `pnpm lint`, `pnpm build`, `pnpm audit --audit-level high` e `pnpm test:coverage`, poi fa la review del diff con Claude; risultati e review sono scritti in `REVIEW.MD` nella root (exit code 1 se un controllo fallisce; `--skip-checks` li salta) (`scripts/review.js`, chiamata diretta all'API con `fetch`, senza SDK). Richiede `ANTHROPIC_API_KEY` in `.env`. Attenzione: il contenuto del diff viene inviato ad Anthropic; `.env*`, lockfile, artefatti di build e `REVIEW.MD` sono esclusi, ma controlla di non avere segreti in altri file modificati. Senza opzioni usa le modifiche non committate; `--staged` solo lo staging, `--base <ref>` il branch rispetto a `<ref>`, `--model <id>` per cambiare modello (o `ANTHROPIC_REVIEW_MODEL`).
- `pnpm test` / `pnpm test:coverage` — Vitest (jsdom) on `tests/`; coverage thresholds are 80% on `src/`.
- `pnpm build` — `tsc -b` + Vite web build.
- `pnpm build:electron` — cleans `dist/` and `out/`, builds with electron-vite, packages Windows (zip) and Linux (AppImage/deb) into `dist/`.

CI (`.github/workflows/ci.yml`) runs lint, tests with coverage, `build`, and `build:electron` on PRs, so make sure all of them pass. `.github/workflows/review.yml` posts the Claude review of the diff (`scripts/review.js --skip-checks --base`) as a comment when a PR is opened; it needs the `ANTHROPIC_API_KEY` repository secret and is skipped for fork PRs.

## Environment

`.env` needs `VITE_APP` (`web`/`desktop`), which only picks the target for `pnpm dev`. Each build config hard-codes `import.meta.env.VITE_APP` through `define` (`electron.vite.config.ts` → `desktop`, `vite.config.ts` → `web`), so `.env` can never produce a desktop build with web behavior. `.env` also needs `VITE_ENV` (`development` enables dev behavior in `electron/main.ts`). API keys of the app are not in `.env`: users enter them in the in-app settings, and they are kept in client storage. The only exception is `ANTHROPIC_API_KEY`, used by the developer script `pnpm review` and never bundled in the app.

## Architecture

- **Two build configs:** `vite.config.ts` (web + PWA) and `electron.vite.config.ts` (main `electron/main.ts`, preload `electron/preload.ts`, renderer = `src/`). Output goes to `out/` (Electron) and `dist/`.
- **Web vs desktop persistence:** `src/hooks/useAppHooks.ts` checks `import.meta.env.VITE_APP` and picks a backend. Desktop uses `useStorage`, which goes through `window.electronAPI` (preload) to the `save-data`/`load-data` IPC handlers. Those write `<key>.json` under Electron's `userData`. Web uses `useDrafts`/localStorage. Both are adapted to one interface that `App.tsx` consumes, so any change to draft operations must be made in both paths. `src/utils/storage.ts` and `LocalStorageLimitModal` handle the ~5MB localStorage limit on web.
- **AI layer:** `src/services/ai.ts` holds only what is shared by all providers (prompts, privacy redaction, fallbacks) and exposes `refineEmail`, `reviseEmail`, `generateTitle`, `generateSubject`, `querySavedEmails`, `getModels`. Each provider has its own file in `src/services/providers/` (`gemini`, `openai`, `anthropic`, `lmstudio`) implementing the `AiProvider` interface from `types.ts` (`complete` + `listModels`), registered in `providers/index.ts`. SDKs are called straight from the renderer; Anthropic and LM Studio use raw `fetch` (Anthropic with the `anthropic-dangerous-direct-browser-access` header; LM Studio with URL normalization to `/api/v1`, its URL can come from localStorage `sentai_lmstudio_url`). To add a provider, create its file, extend `Provider` in `types.ts` and register it in `index.ts`.
- **State/logic hooks:** `useEmailLogic` orchestrates the editor and AI actions. Components in `src/components/` are mostly presentational modals and panels. Shared types are in `src/types/` (including the `electronAPI` typing in `electron.d.ts`).
- PDF export uses `pdfjs-dist` (`src/utils/pdf.ts`).

## Conventions

- Commit messages: Conventional Commits (`feat`, `fix`, `docs`, `refactor`, `chore`, …) per `.github/copilot-commit-message-instructions.md`. Recent history uses Italian descriptions.
- Code review guidance (`.github/copilot-instructions.md`): avoid `any` and unsafe casts, handle errors in every async/network call, avoid `dangerouslySetInnerHTML`, and keep accessibility in mind (semantic elements, labels, keyboard navigation). Review comments are written in Italian.
- A jscpd code-duplication workflow runs in CI, so extract repeated logic instead of copying it.
