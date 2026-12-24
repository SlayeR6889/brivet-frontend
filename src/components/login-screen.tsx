"use client";

import { useEffect, useState } from "react";
import { Command, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
    <div className="relative grid min-h-screen w-full lg:grid-cols-2">
      {/* Left showcase panel (shadcn Authentication style) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-zinc-950 p-10 text-white lg:flex">
        <div className="bg-grid-zinc pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-zinc-950/80" />

        <div className="relative z-10 flex items-center gap-2.5 text-lg font-medium tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-zinc-950">
            <Command className="h-4 w-4" />
          </span>
          <span>Brivet</span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <blockquote className="space-y-3">
            <p className="text-lg leading-relaxed font-normal text-zinc-100">
              &ldquo;Brivet gives our operations team clear visibility across every shift, outlet
              visit, order, and live field route without slowing reps down.&rdquo;
            </p>
            <footer className="text-sm text-zinc-400">
              Field-Force Operations · Secured with RBAC &amp; JWT
            </footer>
          </blockquote>
        </div>
      </div>

      {/* Right auth form panel */}
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10">
        {/* Mobile brand mark */}
        <div className="mb-8 flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground lg:hidden">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 text-white">
            <Command className="h-4 w-4" />
          </span>
          <span>Brivet</span>
        </div>

        <div className="mx-auto flex w-full max-w-[360px] flex-col justify-center space-y-6">
          <div className="flex flex-col space-y-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Sign in to your account
            </h1>
            <p className="text-sm text-muted-foreground">
              Enter your work email below to access Brivet
            </p>
          </div>

          <Tabs
            value={mode}
            onValueChange={(value) => {
              setMode(value as "password" | "otp");
              setError(null);
              setInfo(null);
            }}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="password">Password</TabsTrigger>
              <TabsTrigger value="otp">Email OTP</TabsTrigger>
            </TabsList>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            {info && (
              <div
                role="status"
                className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800"
              >
                {info}
              </div>
            )}

            <TabsContent value="password" className="mt-4">
              <form onSubmit={(e) => void handlePasswordSubmit(e)} className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect="off"
                    required
                    disabled={busy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@brivet.com"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="login-password">Password</Label>
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    disabled={busy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                  />
                </div>

                <Button type="submit" disabled={busy} className="mt-1 h-10 w-full">
                  {busy ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      <ShieldCheck />
                      Sign in with Email
                    </>
                  )}
                </Button>
              </form>
            </TabsContent>

            <TabsContent value="otp" className="mt-4 space-y-4">
              {config && !config.emailOtpReady && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
                  Email OTP sender is not configured yet. Connect an email provider in Railway to
                  receive inbox codes, or sign in with your password.
                </div>
              )}

              <form onSubmit={(e) => void handleSendOtp(e)} className="grid gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="otp-email">Email</Label>
                  <Input
                    id="otp-email"
                    type="email"
                    autoCapitalize="none"
                    autoComplete="email"
                    required
                    disabled={busy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@brivet.com"
                  />
                </div>
                <Button
                  type="submit"
                  variant={otpSent ? "outline" : "default"}
                  disabled={busy}
                  className="h-10 w-full"
                >
                  {busy && !otpSent ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Sending code...
                    </>
                  ) : (
                    <>
                      <KeyRound />
                      {otpSent ? "Resend 6-digit Code" : "Send Login Code"}
                    </>
                  )}
                </Button>
              </form>

              {otpSent && (
                <form
                  onSubmit={(e) => void handleVerifyOtp(e)}
                  className="grid gap-3 border-t border-border pt-4"
                >
                  <div className="grid gap-2">
                    <Label htmlFor="otp-code">6-digit code</Label>
                    <Input
                      id="otp-code"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      disabled={busy}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="text-center font-mono text-base tracking-[0.45em]"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={busy || otpCode.length !== 6}
                    className="h-10 w-full"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      "Verify & Sign In"
                    )}
                  </Button>
                </form>
              )}
            </TabsContent>
          </Tabs>

          <p className="px-4 text-center text-xs leading-relaxed text-muted-foreground">
            Protected by email-only authentication and rotating JWT sessions. Access is scoped by
            your assigned workspace role.
          </p>
        </div>
      </div>
    </div>
  );
}
