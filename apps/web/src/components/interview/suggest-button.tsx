"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { requestStories } from "@/components/interview/story-actions";
import { Button } from "@/components/ui/button";

export function SuggestStoriesButton({ offerId, again }: { offerId: number; again: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await requestStories(offerId);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
          router.refresh();
        })
      }
    >
      {pending ? "Suggesting…" : again ? "Suggest again" : "Suggest"}
    </Button>
  );
}
