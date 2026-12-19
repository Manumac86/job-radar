"use client";

import { useEffect } from "react";

/**
 * Scrolls the selected triage row into view when the selection changes (A-0074): with 25 or 50
 * offers a page, or a short window, the list is taller than the window, and moving to another
 * page keeps the scroll position, which would leave the new selection out of sight. A card taller
 * than the window scrolls inside its column; the next offer's card opens at its top.
 */
export function KeepSelectedInView({ selectedId }: { selectedId: number }) {
  useEffect(() => {
    document
      .querySelector('[data-testid="triage-row"][aria-current="true"]')
      ?.scrollIntoView({ block: "nearest" });
    document.querySelector('[data-testid="triage-card-column"]')?.scrollTo({ top: 0 });
  }, [selectedId]);
  return null;
}
