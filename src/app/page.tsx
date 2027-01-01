"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { LoginScreen } from "@/components/login-screen";
import { getStoredSession } from "@/lib/auth";

export default function HomePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = getStoredSession();
    if (stored) {
      router.replace(stored.user.role === "admin" ? "/admin/dashboard" : "/employee");
      return;
    }
    setReady(true);
  }, [router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] text-sm text-[#53697D]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#F28C28]" />
        Loading Brivet...
      </div>
    );
  }

  return (
    <LoginScreen
      onAuthenticated={(newSession) => {
        router.replace(newSession.user.role === "admin" ? "/admin/dashboard" : "/employee");
      }}
    />
  );
}
