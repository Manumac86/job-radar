"use client";

import { Plus } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { addCompanies, previewCompanies, type PastePreviewRow } from "./actions";

/**
 * Add one company or paste many (target-companies "Adding companies"): one per line, a name and
 * optionally its website. The preview says which ones are already in Job Radar; saving adds
 * the new ones and makes the known ones that are not targets yet targets, as researching.
 * Companies already in the target list are left as they are.
 */
export function AddCompanies({ markets }: { markets: [string, string][] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<PastePreviewRow[] | null>(null);
  const [market, setMarket] = useState("");
  const [pending, start] = useTransition();
  // New companies, and known ones that are not targets yet (they become targets).
  const fresh = preview?.filter((r) => !r.existing?.target) ?? [];
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden /> Add companies
      </Button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setText("");
            setPreview(null);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add companies</DialogTitle>
            <DialogDescription>
              One per line: a name, optionally followed by its website. They are added as
              researching.
            </DialogDescription>
          </DialogHeader>
          <Label htmlFor="companies-paste">Companies</Label>
          <Textarea
            id="companies-paste"
            rows={6}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPreview(null);
            }}
            placeholder={"Contoso\thttps://contoso.example\nFabrikam, fabrikam.example"}
          />
          <div className="grid gap-1">
            <Label htmlFor="companies-market">Market for these companies</Label>
            <select
              id="companies-market"
              value={market}
              onChange={(e) => setMarket(e.target.value)}
              className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm"
            >
              <option value="">Choose later</option>
              {markets.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          {preview ? (
            <ul className="space-y-1 text-sm" aria-label="Preview" data-testid="paste-preview">
              {preview.map((r) => (
                <li key={r.name}>
                  <span className="font-medium">{r.name}</span>
                  {r.website ? <span className="text-muted-foreground"> · {r.website}</span> : null}
                  {r.existing?.target ? (
                    <span className="text-muted-foreground">
                      {" "}
                      · {r.existing.name}: already a target
                    </span>
                  ) : r.existing ? (
                    <span className="text-muted-foreground">
                      {" "}
                      · {r.existing.name}: in Job Radar, becomes a target
                    </span>
                  ) : (
                    <span className="text-ok"> · new</span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          <DialogFooter>
            {preview ? (
              <Button
                disabled={pending || !fresh.length}
                onClick={() =>
                  start(async () => {
                    const r = await addCompanies({
                      rows: fresh.map((x) => ({ name: x.name, website: x.website })),
                      market: (market || null) as
                        "remote_home" | "uk" | "switzerland" | "other" | null,
                    });
                    if (!r.ok) return void toast.error(r.error);
                    toast.success(r.message ?? "Added");
                    setOpen(false);
                    setText("");
                    setPreview(null);
                    router.refresh();
                  })
                }
              >
                {fresh.every((r) => !r.existing)
                  ? `Add ${fresh.length} new`
                  : `Add ${fresh.length}`}
              </Button>
            ) : (
              <Button
                disabled={pending || !text.trim()}
                onClick={() => start(async () => setPreview(await previewCompanies(text)))}
              >
                Preview
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
