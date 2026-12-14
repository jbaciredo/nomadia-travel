# Nomadia support desk

Support desk that classifies incoming support emails with an LLM, assigns each ticket to the owner of its category
and lets owners work them on a kanban board, with an admin view. Built for the Fusuma Advisory technical test.

Stack: Next.js (TypeScript strict) · Supabase (Postgres + Auth) · Vercel AI SDK (Anthropic) · Vercel · Vitest.

> Work in progress. Local setup, demo credentials, model choice, prompt/schema design and decisions will be
> documented here as the specs land.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev
npm test                     # unit tests (Vitest)
```
