"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { mergeInto } from "../actions";

/** Merge another company into this one (target-companies D5), after saying what moves. */
export function MergeControl({
  id,
  name,
  others,
}: {
  id: number;
  name: string;
  others: { id: number; name: string; offers: number; people: number }[];
}) {
  const router = useRouter();
  const [other, setOther] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const chosen = others.find((o) => String(o.id) === other);
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="grid gap-1">
        <Label htmlFor="merge-other">Merge another company into {name}</Label>
        <select
          id="merge-other"
          value={other}
          onChange={(e) => setOther(e.target.value)}
          className="h-9 min-w-56 rounded-md border bg-background px-2 text-sm"
        >
          <option value="">Choose a company</option>
          {others.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </div>
      <Button variant="outline" disabled={!chosen} onClick={() => setConfirm(true)}>
        Merge
      </Button>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Merge {chosen?.name} into {name}?
            </DialogTitle>
            <DialogDescription>
              {chosen
                ? `${chosen.offers} offer${chosen.offers === 1 ? "" : "s"} and ${chosen.people} ${
                    chosen.people === 1 ? "person" : "people"
                  } move to ${name}, with its research and history. `
                : ""}
              Its name becomes an alias, so new offers under it land here. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              disabled={pending || !chosen}
              onClick={() =>
                start(async () => {
                  const r = await mergeInto(id, Number(other));
                  if (!r.ok) return void toast.error(r.error);
                  toast.success(r.message ?? "Merged");
                  setConfirm(false);
                  setOther("");
                  router.refresh();
                })
              }
            >
              Merge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
