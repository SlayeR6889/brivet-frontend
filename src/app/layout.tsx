import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ClerkProviderWrapper } from "@/components/clerk-provider-wrapper";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#09090b",
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Brivet — Field-Force Management",
  description: "Brivet field-force management platform with real-time GPS tracking and RBAC.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Brivet",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased selection:bg-zinc-900 selection:text-white">
        <ClerkProviderWrapper>
          <PwaRegister />
          {children}
        </ClerkProviderWrapper>
      </body>
    </html>
  );
}
