# KARPATHY.md

Engineering guidelines adapted from [`multica-ai/andrej-karpathy-skills`](https://github.com/multica-ai/andrej-karpathy-skills/blob/main/CLAUDE.md) for `brivet-frontend`.

**Tradeoff:** Bias toward caution and clarity over speed. For trivial one-line fixes, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before building a screen, component, or API hook:

- State assumptions explicitly (tier scope, mobile viewport, loading/error states). If uncertain, ask.
- If multiple interpretations exist, present them instead of picking silently.
- If a simpler UI or state flow solves the problem, say so.
- If something is unclear, stop, name what is confusing, and clarify before coding.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- Do not build screens, state libraries, or component abstractions beyond what was asked.
- Do not introduce heavy dependencies when React, Tailwind, and native `fetch` are enough.
- Do not create wrapper components for single-use markup.
- Do not add speculative dark-mode toggles, themes, or configurability that were not requested.
- If 200 lines can be written clearly in 50, rewrite it.

Ask: _"Would a senior frontend engineer say this is overcomplicated?"_ If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

- Do not "improve" adjacent components, styles, or comments unrelated to the task.
- Do not refactor working pages or layout code that were not asked to change.
- Match existing conventions (App Router, Server Components by default, Brivet `@theme` tokens, Zod validation).
- If you spot unrelated dead code, mention it instead of deleting it.
- Remove imports, variables, or props made unused by your own changes.

Every changed line should trace directly to the task.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Convert UI tasks into verifiable checks:

- "Add API integration" -> verify both connected and backend-offline states render cleanly, then pass `npm run check`.
- "Add form" -> validate invalid inputs, keyboard focus, and error feedback, then run `npm run check`.
- "Fix layout bug" -> check mobile (`390px`) and desktop (`1280px`) viewports without overflow.

For multi-step work, state a brief plan with checks:

```text
1. [Step] -> verify: [check]
2. [Step] -> verify: [check]
```

**These guidelines are working when:** diffs stay small, components stay readable, no speculative libraries sneak in, and questions surface before implementation rather than after mistakes.
