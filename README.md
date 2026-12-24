# Brivet Frontend

Web and mobile-web client for the **Brivet** field-force management platform, built with Next.js 15, React 19, TypeScript, and Tailwind CSS v4.

This repository runs independently and pairs with [`brivet-backend`](https://github.com/SlayeR6889/brivet-backend).

## Features (Starter Scaffold)

- Next.js 15 App Router with Server Components by default and strict TypeScript
- Tailwind CSS v4 with centralized Brivet color tokens and Inter font (`next/font/google`)
- Typed, Zod-validated API client (`src/lib/api.ts`) with request timeout and clean error handling
- Live **Backend Connection** panel fetching `/api/v1/health` and `/api/v1/meta` from `brivet-backend`
- Security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `poweredByHeader: false`)
- Accessible status indicators pairing color with text labels

## Prerequisites

- Node.js `>= 22.0.0` (LTS)
- npm `>= 10`

## Quick Start

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Environment Variables

Copy `.env.example` to `.env.local`:

| Variable                   | Default                 | Description                                             |
| :------------------------- | :---------------------- | :------------------------------------------------------ |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:4000` | Base URL of `brivet-backend` (public, safe for browser) |

Never place secrets or private API keys in `NEXT_PUBLIC_*` variables.

## Integration with `brivet-backend`

1. Start `brivet-backend` on `http://localhost:4000` with `CORS_ORIGINS=http://localhost:3000`.
2. Ensure `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000` in this repo's `.env.local`.
3. Refresh `http://localhost:3000` to see live connection status, latency, request ID, and tier feature flags.
4. If the backend is stopped, the frontend still renders cleanly and displays an **Offline / Unreachable** status with a **Recheck** button.

## Scripts

| Command                | Purpose                                      |
| :--------------------- | :------------------------------------------- |
| `npm run dev`          | Start Next.js dev server on port 3000        |
| `npm run build`        | Build production bundle                      |
| `npm start`            | Serve production build on port 3000          |
| `npm run typecheck`    | Run TypeScript check without emitting files  |
| `npm run lint`         | Run Next.js ESLint rules                     |
| `npm run format`       | Format files with Prettier                   |
| `npm run format:check` | Verify formatting                            |
| `npm run check`        | Run typecheck, lint, format check, and build |

## Documentation

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — Directory layout, API integration, and design tokens
- [`AGENTS.md`](./AGENTS.md) — Guidelines for AI coding agents
- [`CLAUDE.md`](./CLAUDE.md) — Claude Code project instructions
- [`KARPATHY.md`](./KARPATHY.md) — Engineering discipline principles
