# CLAUDE.md

Project instructions for Claude Code working in `brivet-frontend`.

Read and follow `KARPATHY.md`, `AGENTS.md`, and `ARCHITECTURE.md` before making non-trivial edits.

## Architecture Summary

- Next.js 15 App Router under `src/app/`.
- Path alias `@/*` maps to `./src/*`.
- `src/lib/env.ts` validates `NEXT_PUBLIC_API_BASE_URL` with Zod.
- `src/lib/api.ts` centralizes typed `fetch` calls with a 5-second abort timeout and Zod response validation.
- `src/components/backend-status.tsx` is the client component verifying live backend connectivity.

## Conventions

- TypeScript strict mode (`strict`, `noUncheckedIndexedAccess`).
- Double quotes, semicolons, trailing commas (`.prettierrc.json`).
- Tailwind CSS v4 tokens defined via `@theme` in `src/app/globals.css`.
- Keep UI crisp, accessible, and free of generic boilerplate or decorative clutter.
- Keep changes minimal and scoped to the request.

## Verification Checklist

Before finishing any change, run:

```bash
npm run check
```

This runs `typecheck`, `lint`, `format:check`, and `build`.
