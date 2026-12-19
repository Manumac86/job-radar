"use client";

// "Start session" (redesign, Today): walks the due items in the order Today lists them. The list
// lives in this tab's sessionStorage only; nothing is sent anywhere.
import { ArrowRight, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const KEY = "job-radar:session";
const EVENT = "job-radar:session";

interface Session {
  items: { href: string; label: string }[];
  i: number;
}

function raw(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(s: Session | null) {
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage the walk simply ends here.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

function useSession(): Session | null {
  const text = useSyncExternalStore(subscribe, raw, () => null);
  try {
    return text ? (JSON.parse(text) as Session) : null;
  } catch {
    return null;
  }
}

export function StartSession({ items }: { items: { href: string; label: string }[] }) {
  const router = useRouter();
  const first = items[0];
  if (!first) return null;
  return (
    <Button
      onClick={() => {
        write({ items, i: 0 });
        router.push(first.href);
      }}
    >
      Start session
    </Button>
  );
}

/** The bar shown while a session runs: where you are, Next and End. */
export function SessionBar() {
  const router = useRouter();
  const pathname = usePathname();
  const s = useSession();
  if (!s || pathname === "/") return null;
  const end = () => {
    write(null);
    router.push("/");
  };
  const next = s.items[s.i + 1];
  return (
    <div
      role="region"
      aria-label="Session"
      data-testid="session-bar"
      // At the top of the page, so it never covers a page's own bottom bar (the phone's next-action
      // bar on an offer).
      className="sticky top-0 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-md border bg-background/95 px-3 py-2 text-sm shadow-sm backdrop-blur"
    >
      <span className="tabular-nums">
        Session · {s.i + 1} of {s.items.length}: {s.items[s.i]?.label}
      </span>
      <Button
        size="sm"
        onClick={() => {
          if (!next) return end();
          write({ ...s, i: s.i + 1 });
          router.push(next.href);
        }}
      >
        {next ? "Next" : "Finish"} <ArrowRight className="size-3.5" />
      </Button>
      <Button size="sm" variant="ghost" onClick={end} aria-label="End session">
        <X className="size-3.5" />
      </Button>
    </div>
  );
}
