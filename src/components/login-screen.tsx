"use client";

import { useEffect, useState } from "react";
import { useAuth, useClerk, useSignIn } from "@clerk/clerk-react";
import { Command, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  exchangeClerkToken,
  fetchAuthConfig,
  loginWithPassword,
  requestEmailOtp,
  verifyEmailOtp,
  type AuthConfig,
  type AuthSession,
} from "@/lib/auth";
import { publicEnv } from "@/lib/env";

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
}

function getClerkErrorMessage(err: unknown, fallback: string): string {
  if (
    err &&
    typeof err === "object" &&
    "errors" in err &&
    Array.isArray((err as { errors?: unknown[] }).errors)
  ) {
    const first = (err as { errors: Array<{ longMessage?: string; message?: string }> }).errors[0];
    if (first?.longMessage) return first.longMessage;
    if (first?.message) return first.message;
  }
  return err instanceof Error ? err.message : fallback;
}

interface OtpPanelProps {
  email: string;
  setEmail: (value: string) => void;
  setError: (value: string | null) => void;
  setInfo: (value: string | null) => void;
  onAuthenticated: (session: AuthSession) => void;
}

function ClerkOtpPanel({ email, setEmail, setError, setInfo, onAuthenticated }: OtpPanelProps) {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { isSignedIn, getToken } = useAuth();
  const { signOut } = useClerk();
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const completeBackendExchange = async () => {
    const token = await getToken({ skipCache: true });
    if (!token) {
      setError("Could not obtain a verified Clerk session token. Please try again.");
      return;
    }
    const res = await exchangeClerkToken(token);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onAuthenticated(res.data);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded || !signIn) return;
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const normalized = email.trim().toLowerCase();
      const created = await signIn.create({ identifier: normalized });
      const emailFactor = created.supportedFirstFactors?.find(
        (factor) => factor.strategy === "email_code",
      );

      if (!emailFactor || !("emailAddressId" in emailFactor)) {
        setError("Email OTP is not available for this account. Try signing in with your password.");
        return;
      }

      await signIn.prepareFirstFactor({
        strategy: "email_code",
        emailAddressId: emailFactor.emailAddressId,
      });

      setOtpSent(true);
      setInfo(`We sent a 6-digit login code to ${normalized}.`);
    } catch (err) {
      setError(getClerkErrorMessage(err, "Could not send login code. Check your email address."));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded || !signIn) return;
    setError(null);
    setBusy(true);
    try {
      const result = await signIn.attemptFirstFactor({
        strategy: "email_code",
        code: otpCode.trim(),
      });

      if (result.status !== "complete" || !result.createdSessionId) {
        setError("Verification is incomplete. Request a new code and try again.");
        return;
      }

      await setActive({ session: result.createdSessionId });
      await completeBackendExchange();
    } catch (err) {
      setError(getClerkErrorMessage(err, "Invalid or expired code. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  if (isSignedIn) {
    return (
      <div className="space-y-3 rounded-md border border-border bg-muted/40 p-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          You have an active Clerk session on this device. Continue to verify your Brivet workspace
          access, or switch accounts.
        </p>
        <Button
          type="button"
          disabled={busy}
          className="h-10 w-full"
          onClick={() => {
            setError(null);
            setBusy(true);
            void completeBackendExchange().finally(() => setBusy(false));
          }}
        >
          {busy ? (
            <>
              <Loader2 className="animate-spin" />
              Verifying workspace access...
            </>
          ) : (
            <>
              <ShieldCheck />
              Continue with Verified Session
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          className="h-9 w-full"
          onClick={() => {
            setError(null);
            setInfo(null);
            setOtpSent(false);
            setOtpCode("");
            void signOut();
          }}
        >
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void handleSendOtp(e)} className="grid gap-3">
        <div className="grid gap-2">
          <Label htmlFor="otp-email">Email</Label>
          <Input
            id="otp-email"
            type="email"
            autoCapitalize="none"
            autoComplete="email"
            required
            disabled={busy || !isLoaded}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@brivet.com"
          />
        </div>
        <Button
          type="submit"
          variant={otpSent ? "outline" : "default"}
          disabled={busy || !isLoaded}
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
          <Button type="submit" disabled={busy || otpCode.length !== 6} className="h-10 w-full">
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
    </div>
  );
}

function BackendOtpPanel({
  email,
  setEmail,
  setError,
  setInfo,
  onAuthenticated,
  config,
}: OtpPanelProps & { config: AuthConfig | null }) {
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);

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
    <div className="space-y-4">
      {config && !config.emailOtpReady && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
          Email OTP sender is not configured yet. Sign in with your password or connect Clerk.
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
          <Button type="submit" disabled={busy || otpCode.length !== 6} className="h-10 w-full">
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
    </div>
  );
}

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const clerkEnabled = Boolean(publicEnv.clerkPublishableKey);
  const [mode, setMode] = useState<"password" | "otp">(clerkEnabled ? "otp" : "password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
              Field-Force Operations · Secured by Clerk, RBAC &amp; JWT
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
              <TabsTrigger value="otp">Email OTP</TabsTrigger>
              <TabsTrigger value="password">Password</TabsTrigger>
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

            <TabsContent value="otp" className="mt-4 space-y-4">
              {clerkEnabled ? (
                <ClerkOtpPanel
                  email={email}
                  setEmail={setEmail}
                  setError={setError}
                  setInfo={setInfo}
                  onAuthenticated={onAuthenticated}
                />
              ) : (
                <BackendOtpPanel
                  email={email}
                  setEmail={setEmail}
                  setError={setError}
                  setInfo={setInfo}
                  onAuthenticated={onAuthenticated}
                  config={config}
                />
              )}
            </TabsContent>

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
          </Tabs>

          <p className="px-4 text-center text-xs leading-relaxed text-muted-foreground">
            Protected by email-only authentication{clerkEnabled ? " via Clerk" : ""} and rotating
            JWT sessions. Access is scoped by your assigned workspace role.
          </p>
        </div>
      </div>
    </div>
  );
}
