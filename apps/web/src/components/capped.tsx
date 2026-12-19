import type { ReactNode } from "react";

// A server component: it takes a render function, which a client component cannot receive.
/** At most `max` items, then the rest behind "N more" (redesign D3: three per section). */
export function Capped<T>({
  items,
  max = 3,
  render,
}: {
  items: T[];
  max?: number;
  render: (item: T, index: number) => ReactNode;
}) {
  const head = items.slice(0, max);
  const rest = items.slice(max);
  return (
    <>
      {head.map(render)}
      {rest.length ? (
        <li className="list-none">
          <details>
            <summary className="cursor-pointer text-sm text-muted-foreground">
              {rest.length} more
            </summary>
            <ul className="mt-1 space-y-1">{rest.map((x, i) => render(x, i + max))}</ul>
          </details>
        </li>
      ) : null}
    </>
  );
}
