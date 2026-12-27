"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BellRing,
  HeartHandshake,
  Home,
  LogOut,
  MessageSquareHeart,
  Settings,
  Sparkles,
  Sprout,
  Users,
  Volume2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DESKTOP_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: Home },
  { href: "/people", label: "People", icon: Users },
  { href: "/memories", label: "Memories", icon: Sparkles },
  { href: "/reconnect", label: "Reconnect", icon: MessageSquareHeart },
  { href: "/voice-studio", label: "Voice", icon: Volume2 },
  { href: "/reminders", label: "Reminders", icon: BellRing },
  { href: "/garden", label: "Garden", icon: Sprout },
];

const MOBILE_NAV = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/people", label: "People", icon: Users },
  { href: "/memories", label: "Memory", icon: Sparkles },
  { href: "/reminders", label: "Remind", icon: BellRing },
  { href: "/garden", label: "Garden", icon: Sprout },
];

export function AppShell({
  children,
  userEmail,
}: {
  children: React.ReactNode;
  userEmail?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.push("/auth/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-amber-50/30">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 sm:px-4 py-2.5">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-semibold shrink-0"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                <HeartHandshake className="h-4 w-4" />
              </span>
              <span className="tracking-tight">BANDHAM</span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-0.5"
            >
              {DESKTOP_NAV.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap",
                      active
                        ? "bg-amber-100/80 text-amber-950"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {userEmail && (
              <span className="hidden 2xl:inline-block truncate max-w-36 text-xs text-muted-foreground mr-1">
                {userEmail}
              </span>
            )}
            <Link
              href="/settings"
              aria-label="Settings and privacy"
              className={cn(
                "inline-flex items-center justify-center rounded-md p-2 text-sm transition-colors",
                pathname === "/settings"
                  ? "bg-amber-100/80 text-amber-950"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Settings className="h-4 w-4" />
            </Link>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>

        <div className="md:hidden border-t px-3 py-1.5 flex items-center gap-2 overflow-x-auto text-xs">
          <Link
            href="/reconnect"
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 whitespace-nowrap border",
              pathname === "/reconnect"
                ? "bg-amber-100 text-amber-950 border-amber-300"
                : "bg-background text-muted-foreground"
            )}
          >
            <MessageSquareHeart className="h-3 w-3" />
            Reconnect
          </Link>
          <Link
            href="/voice-studio"
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 whitespace-nowrap border",
              pathname === "/voice-studio"
                ? "bg-amber-100 text-amber-950 border-amber-300"
                : "bg-background text-muted-foreground"
            )}
          >
            <Volume2 className="h-3 w-3" />
            Voice Studio
          </Link>
          <Link
            href="/settings"
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 whitespace-nowrap border",
              pathname === "/settings"
                ? "bg-amber-100 text-amber-950 border-amber-300"
                : "bg-background text-muted-foreground"
            )}
          >
            <Settings className="h-3 w-3" />
            Settings
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-3 sm:px-4 py-6 pb-24 md:pb-10">
        {children}
      </main>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 border-t bg-background/95 backdrop-blur-sm"
      >
        <div className="grid grid-cols-5 h-14">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                  active ? "text-amber-900" : "text-muted-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
