import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import { Footer } from "@/components/layout/Footer";
import { SwRegister } from "@/components/layout/SwRegister";
import { SessionProvider } from "@/lib/session";
import { DemoRoleBar } from "@/components/session/DemoRoleBar";
import { NotificationsProvider } from "@/lib/notifications-context";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
const body = Figtree({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Vanguard: Rwanda youth sports talent platform",
    template: "%s | Vanguard",
  },
  description:
    "Build a sports portfolio, find tryouts near you and get discovered by verified coaches and scouts across Rwanda.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/logo.svg",
    apple: "/logo.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#1D6B45",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <SessionProvider>
          <NotificationsProvider>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
            >
              Skip to content
            </a>
            <Header />
            <DemoRoleBar />
            <main id="main" className="min-h-[70vh] pb-20 md:pb-0">
              {children}
            </main>
            <Footer />
            <BottomNav />
            <SwRegister />
          </NotificationsProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
