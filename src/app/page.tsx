import Link from "next/link";
import {
  ArrowRight,
  HeartHandshake,
  Mic,
  PhoneCall,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const STEPS = [
  {
    icon: Mic,
    title: "1. Share a real memory",
    description:
      "Record a short voice clip or type a memory in Telugu, English, or code-mixed speech. You review and approve every transcript.",
  },
  {
    icon: Sparkles,
    title: "2. Get grounded starters",
    description:
      "Sarvam 105B turns only what you shared into three warm, natural conversation openers—never fabricated memories.",
  },
  {
    icon: PhoneCall,
    title: "3. Make the real call",
    description:
      "Tap to open your own phone dialer, speak human-to-human, then manually confirm the completed conversation.",
  },
  {
    icon: ShieldCheck,
    title: "4. Stay gently connected",
    description:
      "Remember follow-up topics at your own pace—no guilt scores, no auto-calls, and full respect for paused boundaries.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-amber-50/70 via-background to-background">
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
              <HeartHandshake className="h-4 w-4" />
            </span>
            <span>BANDHAM AI</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/auth/login"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Sign in
            </Link>
            <Link href="/auth/signup" className={buttonVariants({ size: "sm" })}>
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-12 sm:py-16">
        <section className="mx-auto max-w-2xl text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
            Sarvam AI Year-End Hackathon • Call Family More
          </div>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-balance">
            AI that brings people together, then gets out of the way.
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground text-pretty">
            BANDHAM turns your real memories into warm conversation starters
            and multilingual voice notes—so the hardest part of calling family
            becomes easy, natural, and human.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              href="/auth/signup"
              className={buttonVariants({ size: "lg", className: "w-full sm:w-auto" })}
            >
              Start your circle
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "w-full sm:w-auto",
              })}
            >
              Open dashboard
            </Link>
          </div>
        </section>

        <section className="mt-14 grid gap-4 sm:grid-cols-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <Card key={step.title} className="border-amber-900/10">
                <CardContent className="pt-6 space-y-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="font-semibold">{step.title}</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {step.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </section>
      </main>

      <footer className="border-t py-6 text-center text-xs text-muted-foreground px-4">
        BANDHAM AI • Built with Next.js, Supabase, and Sarvam models. Never
        auto-calls or fabricates memories.
      </footer>
    </div>
  );
}
