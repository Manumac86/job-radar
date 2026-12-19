"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Kbd } from "@/components/kbd";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Every key, for the help panel (redesign D4). */
export const TRIAGE_KEYS: [string, string][] = [
  ["J", "Next offer"],
  ["K", "Previous offer"],
  ["S", "Shortlist, or back to new"],
  ["D", "Dismiss; then a number picks the reason"],
  ["Z", "Snooze"],
  ["A", "Mark as applied"],
  ["O", "Open the offer page"],
  ["Enter", "Open the detail"],
  ["/", "Search"],
  ["?", "These keys"],
];

/** True while the owner is typing, or inside a dialog or menu that owns the keys. */
export function typingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.closest('[role="dialog"], [role="menu"], [role="listbox"]'));
}

/** True for a focused link, button or other control, whose own Enter must keep working. */
export function interactiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(
    target.closest('a[href], button, summary, [role="button"], [role="link"], [role="tab"], label'),
  );
}

/** The action a key stands for, or null. Letters ignore case; modifiers are never shortcuts. */
export function keyAction(
  e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey">,
): "next" | "prev" | "open" | "search" | "help" | "s" | "d" | "z" | "a" | "o" | null {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  const k = e.key;
  if (k === "?") return "help";
  if (k === "/") return "search";
  if (k === "Enter") return "open";
  const l = k.toLowerCase();
  if (l === "j") return "next";
  if (l === "k") return "prev";
  if (["s", "d", "z", "a", "o"].includes(l)) return l as "s" | "d" | "z" | "a" | "o";
  return null;
}

/**
 * Keyboard triage (redesign D4). It acts on the card shown on the page: a key presses the
 * card's button that carries the same `data-shortcut`, so every key is also a click away.
 * Keys do nothing while the owner types.
 */
export function TriageKeys({
  nextHref,
  prevHref,
  openHref,
}: {
  nextHref: string | null;
  prevHref: string | null;
  /** Enter: the detail of the selected offer (triage view); null on the detail itself. */
  openHref: string | null;
}) {
  const router = useRouter();
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || typingTarget(e.target)) return;
      const action = keyAction(e);
      if (!action) return;
      // Enter opens the detail only when nothing else has focus (review: a focused row or
      // button keeps its own Enter).
      if (action === "open" && interactiveTarget(e.target)) return;
      const card = document.querySelector('[data-testid="decision-card"]');
      const press = (key: string) => {
        const el = card?.querySelector<HTMLElement>(`[data-shortcut="${key}"]`);
        if (!el || el.hasAttribute("disabled")) return false;
        el.click();
        return true;
      };
      let handled = true;
      if (action === "next") {
        if (nextHref) router.push(nextHref, { scroll: false });
      } else if (action === "prev") {
        if (prevHref) router.push(prevHref, { scroll: false });
      } else if (action === "open") {
        if (openHref) router.push(openHref);
        else handled = false;
      } else if (action === "search") {
        const box = document.querySelector<HTMLInputElement>('input[aria-label="Search offers"]');
        if (box) box.focus();
        else handled = false;
      } else if (action === "help") setHelp(true);
      else handled = press(action);
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nextHref, prevHref, openHref, router]);
  return (
    <Dialog open={help} onOpenChange={setHelp}>
      <DialogContent aria-describedby="keys-help-description">
        <DialogHeader>
          <DialogTitle>Keys</DialogTitle>
          <DialogDescription id="keys-help-description">
            They act on the offer shown, and do nothing while you type.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm" data-testid="keys-help">
          {TRIAGE_KEYS.map(([k, label]) => (
            <div key={k} className="contents">
              <dt>
                <Kbd>{k}</Kbd>
              </dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
