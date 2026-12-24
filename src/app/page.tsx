import { ClipboardList, Layers, ShieldCheck, Smartphone } from "lucide-react";
import { BackendStatus } from "@/components/backend-status";

const PILLARS = [
  {
    icon: Smartphone,
    title: "Android-First Ready",
    description: "Responsive layouts designed to wrap cleanly in Capacitor Android when needed.",
  },
  {
    icon: ClipboardList,
    title: "Starter Scope Honest",
    description: "Attendance, manual visits, and order entry come first; GPS stays gated by tier.",
  },
  {
    icon: ShieldCheck,
    title: "Strict & Validated",
    description: "TypeScript strict mode, Zod API response checks, and secure response headers.",
  },
  {
    icon: Layers,
    title: "Independent Repos",
    description: "Runs standalone and integrates with brivet-backend via a single API base URL.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-brand-navy text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-blue text-base font-bold">
              B
            </span>
            <div>
              <p className="text-base font-semibold leading-tight">Brivet</p>
              <p className="text-xs text-slate-300">Field-Force Management</p>
            </div>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-100 ring-1 ring-white/20">
            Starter Scaffold
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-navy sm:text-3xl">
            Brivet Frontend Workspace
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            This runnable starter connects to{" "}
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-xs text-brand-navy">
              brivet-backend
            </code>{" "}
            to verify API health, CORS, and package-tier feature flags before building feature
            screens.
          </p>
        </div>

        <BackendStatus />

        <section aria-label="Starter architecture principles" className="grid gap-4 sm:grid-cols-2">
          {PILLARS.map(({ icon: Icon, title, description }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2.5">
                <Icon className="h-5 w-5 text-brand-blue" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-brand-navy">{title}</h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
