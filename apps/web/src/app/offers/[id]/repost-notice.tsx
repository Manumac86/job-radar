"use client";

// "Possible repost" (conversations-and-reposts D3, D4): the owner merges or keeps them apart.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { keepApartFromRepost, mergeAsRepost } from "./actions";

export function RepostNotice({
  offerId,
  candidates,
}: {
  offerId: number;
  candidates: { id: number; title: string; firstSeen: string; source: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!candidates.length) return null;
  const run = (
    fn: () => Promise<{ ok: boolean; message?: string; error?: string; href?: string }>,
  ) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error ?? "Not done");
      toast.success(r.message ?? "Done");
      if (r.href) router.push(r.href);
      else router.refresh();
    });
  return (
    <div
      className="mb-4 space-y-2 rounded-md border border-warn/40 bg-warn-bg p-3 text-sm"
      data-testid="repost-notice"
    >
      {candidates.map((c) => (
        <div key={c.id} className="flex flex-wrap items-center gap-2">
          <span>
            Possible repost of{" "}
            <Link href={`/offers/${c.id}`} className="font-medium underline">
              {c.title}
            </Link>{" "}
            <span className="text-muted-foreground">
              (first seen {c.firstSeen}, {c.source})
            </span>
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => mergeAsRepost(offerId, c.id))}
          >
            Merge
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => run(() => keepApartFromRepost(offerId, c.id))}
          >
            Not the same
          </Button>
        </div>
      ))}
    </div>
  );
}
