import { dataDir, navCounts, unreadCount } from "@job-radar/db";
import { SessionBar } from "@/components/session";
import { readPreferences } from "@/lib/profile";
import { loadToday } from "@/lib/today";
import { Bell } from "lucide-react";
import Link from "next/link";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider, ThemeToggle } from "@/components/theme-toggle";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { db } from "@/lib/db";
import { switzerFaces, switzerFontFaceCss } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Job Radar", template: "%s · Job Radar" },
  description: "Local job and freelance radar",
  robots: { index: false, follow: false },
  // The home-screen name, whatever page it was added from (app-icon change, design D5). The icons
  // and the manifest come from the metadata files next to this layout.
  appleWebApp: { title: "Job Radar" },
};

// The status bar of the home-screen app matches the page in each theme.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

// Self-hosted faces, no network at build or run time (redesign D7): Inter (OFL) for text, and
// Inter Display through its optical-size axis for titles and figures. The owner's own Switzer is
// used first when its files are in the git-ignored data folder.
const inter = localFont({
  src: [
    { path: "./fonts/inter-opsz-latin.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/inter-opsz-latin-ext.woff2", weight: "100 900", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
});

// Every page reads the live local database.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  const unread = unreadCount(db());
  const switzer = switzerFontFaceCss(switzerFaces(dataDir()));
  return (
    // next-themes sets the theme class before hydration.
    <html lang="en" suppressHydrationWarning className={inter.variable}>
      <body>
        {switzer ? <style>{switzer}</style> : null}
        {/* Keyboard users jump past the rail and the top bar (redesign group 1). */}
        <a
          href="#page-content"
          className="sr-only z-50 rounded-full bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to results
        </a>
        <ThemeProvider>
          <TooltipProvider>
            <SidebarProvider>
              <AppSidebar
                counts={{
                  ...navCounts(db()),
                  todayDue: loadToday(db(), readPreferences().prefs, new Date(), true).due,
                }}
              />
              <SidebarInset className="min-w-0">
                <header className="flex h-12 items-center gap-2 border-b bg-background/95 px-4">
                  <SidebarTrigger />
                  <div className="ml-auto flex items-center gap-1">
                    {/* The bell replaces the Notifications entry of the rail (redesign D1). */}
                    <Link
                      href="/notifications"
                      aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
                      data-testid="bell"
                      className="relative inline-flex size-9 items-center justify-center rounded-full hover:bg-accent"
                    >
                      <Bell className="size-4" aria-hidden />
                      {unread ? (
                        <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[11px] leading-4 font-medium text-primary-foreground tabular-nums">
                          {unread}
                        </span>
                      ) : null}
                    </Link>
                    <ThemeToggle />
                  </div>
                </header>
                {/* SidebarInset is the <main> landmark; this is its content column. A page with a
                    [data-fill-window] block (the offers table) gets a column the height of the
                    window below the header, so that block takes what is left and scrolls inside. */}
                <div
                  id="page-content"
                  tabIndex={-1}
                  data-testid="page-content"
                  className="mx-auto w-full outline-none max-w-[96rem] flex-1 px-4 py-6 md:px-8 md:py-8 has-[[data-full-bleed]]:max-w-none md:has-[[data-fill-window]]:flex md:has-[[data-fill-window]]:h-[calc(100dvh-3rem)] md:has-[[data-fill-window]]:flex-none md:has-[[data-fill-window]]:flex-col md:has-[[data-fill-window]]:overflow-y-auto"
                >
                  <SessionBar />
                  {children}
                </div>
              </SidebarInset>
            </SidebarProvider>
            <Toaster richColors />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
