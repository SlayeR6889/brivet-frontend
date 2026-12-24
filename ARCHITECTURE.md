# Architecture

## Overview

`brivet-frontend` is a standalone Next.js 15 (App Router) web application for Brivet. It starts lean and communicates exclusively with `brivet-backend` over HTTP/JSON using a typed, Zod-validated client.

```text
Browser / Mobile Web (Android-first)
        │
        ▼
brivet-frontend (Next.js 15 :3000)
  ├── src/app/layout.tsx         (Inter font, metadata, global styles)
  ├── src/app/page.tsx           (Server Component shell)
  └── src/components/
        └── backend-status.tsx   (Client Component polling health + meta)
              │
              │  src/lib/api.ts  (5s timeout + Zod schema validation)
              ▼
brivet-backend (Express 5 :4000)
  ├── GET /api/v1/health
  └── GET /api/v1/meta
```

## Directory Structure

```text
brivet-frontend/
├── src/
│   ├── app/
│   │   ├── globals.css              # Tailwind CSS v4 + Brivet @theme tokens
│   │   ├── layout.tsx               # Root layout, font, and metadata
│   │   └── page.tsx                 # Starter status & overview page
│   ├── components/
│   │   └── backend-status.tsx       # Live backend health/meta indicator
│   └── lib/
│       ├── api.ts                   # Typed fetch wrapper with Zod validation
│       └── env.ts                   # Public environment variable validation
├── .env.example
├── .gitignore
├── .prettierignore
├── .prettierrc.json
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
└── tsconfig.json
```

## Design Tokens

Centralized in `src/app/globals.css` under `@theme`:

| Token                     | Hex       | Usage                                                |
| :------------------------ | :-------- | :--------------------------------------------------- |
| `--color-brand-navy`      | `#0f1f38` | Header, primary headings, high-contrast text         |
| `--color-brand-blue`      | `#2563eb` | Brand accents, primary actions                       |
| `--color-status-pending`  | `#b45309` | Pending status (always paired with text)             |
| `--color-status-approved` | `#0d9488` | Connected / approved status (paired with text)       |
| `--color-status-rejected` | `#dc2626` | Offline / rejected / error status (paired with text) |
| `--color-status-synced`   | `#2563eb` | Enabled / synced status (paired with text)           |

## Key Technical Decisions

- **Next.js 15 + React 19 + TypeScript strict:** App Router with Server Components by default for fast loads and small client bundles.
- **Tailwind CSS v4:** Zero-runtime utility CSS with centralized `@theme` tokens.
- **Zod at the API boundary:** Protects the UI from unexpected or malformed backend payloads.
- **No premature UI kit bloat:** Start with clean Tailwind components and `lucide-react`. Add Radix UI / `shadcn/ui` primitives as interactive forms, dialogs, and tables are built.
- **Capacitor compatibility:** Keep layouts responsive and avoid server-only assumptions for employee-facing mobile screens if wrapped for Android later.

## Security Baseline

- `poweredByHeader: false` in `next.config.ts`.
- Baseline headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
- Only `NEXT_PUBLIC_API_BASE_URL` is exposed to the browser. Never expose secrets via `NEXT_PUBLIC_*`.
- Strict React escaping; no `dangerouslySetInnerHTML`.

## Planned Evolution (When Approved)

Add authenticated App Router route groups for employee workflows (5-tab bottom bar: Home, Attendance, Visits, Orders, Profile) and admin workflows (sidebar: Dashboard, Team, Attendance, Visits, Orders, Reports, Settings), plus shared form validation and accessible component primitives.
