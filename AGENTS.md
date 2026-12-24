# AGENTS.md

Instructions for AI coding agents working in `brivet-frontend`.

## Project Context

- **Repository:** `brivet-frontend` (Next.js web and mobile-web client for Brivet)
- **Companion repository:** `brivet-backend` (Express 5 + TypeScript REST API)
- **Stack:** Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Lucide React, Zod
- **Mobile target:** Android-first responsive web UI, designed to stay compatible with Capacitor Android wrapping.
- **Default tier:** `starter` (Package 1). Never display fake GPS or unimplemented Business/Advanced features as live.

## Commands

- Install: `npm ci` (or `npm install` when updating dependencies)
- Dev server: `npm run dev`
- Type check: `npm run typecheck`
- Lint: `npm run lint`
- Format check: `npm run format:check`
- Format write: `npm run format`
- Build: `npm run build`
- Full verification: `npm run check`

## Engineering Rules

1. Follow `KARPATHY.md` (think before coding, simplicity first, surgical changes, goal-driven verification).
2. Default to React Server Components. Add `"use client"` only where browser APIs, state, or event handlers are required.
3. Validate API responses and public env vars with Zod in `src/lib/`.
4. Keep visual styling on the centralized tokens in `src/app/globals.css`. Always pair status colors with text labels.
5. Maintain accessibility: semantic HTML, keyboard focus styles, `aria-hidden` on decorative icons, no disabled pinch-zoom, and touch targets of at least `40px` to `44px`.
6. Never put secrets in `NEXT_PUBLIC_*` environment variables.
7. Run `npm run check` before claiming a task is complete.

## Git & Commits

- Never commit `.env*` files (except `.env.example`), secrets, `.next/`, or `node_modules/`.
- Keep commits small and focused on one logical change.
- Update `ARCHITECTURE.md` and `README.md` when adding routes or environment variables.
