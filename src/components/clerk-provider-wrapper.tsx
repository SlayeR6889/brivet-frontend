"use client";

import { ClerkProvider } from "@clerk/clerk-react";
import { publicEnv } from "@/lib/env";

export function ClerkProviderWrapper({ children }: { children: React.ReactNode }) {
  if (!publicEnv.clerkPublishableKey) {
    return <>{children}</>;
  }

  return <ClerkProvider publishableKey={publicEnv.clerkPublishableKey}>{children}</ClerkProvider>;
}
