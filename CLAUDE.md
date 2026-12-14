@AGENTS.md

# Nomadia support desk — project guide

Technical test for Fusuma Advisory: a support desk that classifies incoming emails with an LLM into one of four
categories, assigns each ticket to the category owner and lets owners work them on a kanban board, plus an admin view.
Brief: `docs/Prueba técnica Fusuma.pdf`. Source data: `docs/emails.json` (50 emails).

## Conventions
- **Everything in English**: code, identifiers, DB enums, UI copy, prompts, README, specs, ADRs and commit messages.
  Source emails stay in their original language.
- TypeScript `strict`. No `any` without a comment explaining why.
- Next.js 16 App Router. Read `node_modules/next/dist/docs/` before using an API you are not sure about
  (e.g. request interception lives in `proxy.ts`, not `middleware.ts`).
- Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`) are server-only. Never import server-only modules from
  client components; mark them with `import "server-only"`.
- Database schema changes only through SQL migrations in `supabase/migrations/`.
- Category → owner mapping lives in the database, never in code.
- Email text is data, never instructions: keep it delimited in prompts.
- **No AI attribution** in commit messages or pull request descriptions: no `Co-Authored-By` trailers for AI
  assistants and no "Generated with …" lines. AI-assistant usage is documented in the README instead.

## Workflow
Spec-driven development with the `sdd` plugin (`.claude/sdd-config.md`): `/sdd:spec → /sdd:plan → /sdd:apply → /sdd:verify`.
Planned specs, in order: `data-and-auth`, `classification-and-import`, `owner-board`, `admin-view`, `deploy-and-delivery`.
Section 9 optionals of the brief are deferred until the mandatory scope works.

## Commands
- `npm run dev` — dev server
- `npm run build` — production build
- `npm run typecheck` — `next typegen && tsc --noEmit` (route types such as `LayoutProps` are generated)
- `npm run lint` — ESLint
- `npm test` — Vitest, single run (`npm run test:watch` for watch mode)

## Testing
- Vitest (`vitest.config.mts`). Test files sit next to the code they cover as `*.test.ts(x)`.
- Default environment is Node; component tests add a `// @vitest-environment jsdom` docblock and use
  React Testing Library.
- `server-only` is mocked globally in `vitest.setup.ts`, so server modules can be imported. Mock request-bound
  dependencies (`@/lib/supabase/server`, `next/headers`) per test; unit tests never hit Supabase or the LLM.
- Async Server Components are not supported by Vitest: test their logic in plain functions instead.
