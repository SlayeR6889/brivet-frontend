"use client";

import { useEffect, useState } from "react";
import { KeyRound, Lock, Mail, ShieldCheck } from "lucide-react";
import {
  fetchAuthConfig,
  loginWithPassword,
  requestEmailOtp,
  verifyEmailOtp,
  type AuthConfig,
  type AuthSession,
} from "@/lib/auth";

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
}

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [mode, setMode] = useState<"password" | "otp">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [config, setConfig] = useState<AuthConfig | null>(null);

  useEffect(() => {
    void fetchAuthConfig().then((res) => {
      if (res.ok) setConfig(res.data);
    });
  }, []);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const res = await loginWithPassword(email.trim(), password);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onAuthenticated(res.data);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const res = await requestEmailOtp(email.trim());
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setOtpSent(true);
    setInfo(res.data.message);
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await verifyEmailOtp(email.trim(), otpCode.trim());
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onAuthenticated(res.data);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0f1f38] px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2563eb] text-lg font-bold text-white">
            B
          </span>
          <div>
            <h1 className="text-xl font-bold text-[#0f1f38]">Brivet Sign In</h1>
            <p className="text-xs text-slate-500">Email &amp; OTP authentication · RBAC secured</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("password");
              setError(null);
              setInfo(null);
            }}
            className={`min-h-[38px] rounded-md transition ${
              mode === "password" ? "bg-white text-[#0f1f38] shadow-xs" : "text-slate-600"
            }`}
          >
            Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("otp");
              setError(null);
              setInfo(null);
            }}
            className={`min-h-[38px] rounded-md transition ${
              mode === "otp" ? "bg-white text-[#0f1f38] shadow-xs" : "text-slate-600"
            }`}
          >
            Email OTP
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        {info && (
          <p className="mt-4 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2.5 text-xs font-medium text-teal-800">
            {info}
          </p>
        )}

        {mode === "password" ? (
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email Address</label>
              <div className="relative">
                <Mail className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@brivet.com"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 pr-3 pl-9 text-sm text-[#0f1f38]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
              <div className="relative">
                <Lock className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 pr-3 pl-9 text-sm text-[#0f1f38]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563eb] text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? "Signing in..." : "Sign In"}
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            {config && !config.emailOtpReady && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Email OTP provider is not configured on the backend yet. Add{" "}
                <code className="rounded bg-amber-100 px-1">RESEND_API_KEY</code> (or SMTP) in
                Railway to enable inbox codes.
              </div>
            )}

            <form onSubmit={(e) => void handleSendOtp(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@brivet.com"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 pr-3 pl-9 text-sm text-[#0f1f38]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0f1f38] text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {busy ? "Sending..." : otpSent ? "Resend 6-digit Code" : "Send Login Code"}
              </button>
            </form>

            {otpSent && (
              <form
                onSubmit={(e) => void handleVerifyOtp(e)}
                className="space-y-3 border-t border-slate-200 pt-4"
              >
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    6-Digit Login Code
                  </label>
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-center font-mono text-lg tracking-[0.4em] text-[#0f1f38]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || otpCode.length !== 6}
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563eb] text-sm font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-60"
                >
                  {busy ? "Verifying..." : "Verify & Sign In"}
                </button>
              </form>
            )}
          </div>
        )}

        <p className="mt-6 text-center text-[11px] text-slate-500">
          Only email-based sign-in is enabled. Sessions use rotating JWT tokens.
        </p>
      </div>
    </div>
  );
}
