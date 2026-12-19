"use client";

// People from pasted text (company-people-outreach D2): parsed without a model, shown in an
// editable preview, saved only on confirmation. No request to LinkedIn or any other site.
import { PERSON_KIND_LABELS } from "@job-radar/core/outreach";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { addPastedPeople, previewPeople, type PastedPersonRow } from "../outreach-actions";

type Row = PastedPersonRow & { include: boolean };

export function PeoplePaste({
  companyId,
  companyName,
}: {
  companyId: number;
  companyName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [pending, start] = useTransition();
  const fresh = rows?.filter((r) => !r.existing && r.include && r.name.trim()) ?? [];
  const close = () => {
    setOpen(false);
    setRows(null);
    setText("");
  };
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Add people
      </Button>
      {open ? (
        <Dialog open onOpenChange={(o) => !o && close()}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add people at {companyName}</DialogTitle>
              <DialogDescription>
                One person per line: “Name — Role”, “Name, Role”, or a name line followed by its
                headline. Read on this computer only; check each row before adding.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-1">
              <Label htmlFor="people-paste">People</Label>
              <Textarea
                id="people-paste"
                rows={6}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setRows(null);
                }}
                placeholder={"Jane Roe — VP Engineering\nJohn Doe, Technical Recruiter"}
              />
            </div>
            {rows ? (
              <ul className="space-y-2 text-sm" data-testid="people-preview">
                {rows.map((r, i) => {
                  const update = (patch: Partial<Row>) =>
                    setRows((all) => (all ?? []).map((x, k) => (k === i ? { ...x, ...patch } : x)));
                  return r.existing ? (
                    <li key={`${r.name}-${i}`} className="text-muted-foreground">
                      {r.name}: already here
                    </li>
                  ) : (
                    <li key={`${r.name}-${i}`} className="flex flex-wrap items-center gap-2">
                      <input
                        type="checkbox"
                        aria-label={`Add ${r.name}`}
                        checked={r.include}
                        onChange={(e) => update({ include: e.target.checked })}
                        className="size-4 accent-primary"
                      />
                      <Input
                        aria-label={`Name for row ${i + 1}`}
                        value={r.name}
                        onChange={(e) => update({ name: e.target.value })}
                        className="h-8 w-36"
                      />
                      <Input
                        aria-label={`Role for ${r.name}`}
                        value={r.role ?? ""}
                        onChange={(e) => update({ role: e.target.value || null })}
                        className="h-8 w-44"
                        placeholder="Role"
                      />
                      <select
                        aria-label={`Kind for ${r.name}`}
                        value={r.kind ?? ""}
                        onChange={(e) => update({ kind: e.target.value || null })}
                        className="h-8 rounded-md border bg-background px-2 text-sm"
                      >
                        <option value="">Not set</option>
                        {Object.entries(PERSON_KIND_LABELS).map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <DialogFooter>
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
              {rows ? (
                <Button
                  disabled={pending || !fresh.length}
                  onClick={() =>
                    start(async () => {
                      const r = await addPastedPeople({
                        companyId,
                        rows: fresh.map((x) => ({
                          name: x.name,
                          role: x.role,
                          kind: (x.kind || null) as "peer" | null,
                        })),
                      });
                      if (!r.ok) return void toast.error(r.error);
                      toast.success(r.message);
                      close();
                      router.refresh();
                    })
                  }
                >
                  Add {fresh.length} new
                </Button>
              ) : (
                <Button
                  disabled={pending || !text.trim()}
                  onClick={() =>
                    start(async () =>
                      setRows(
                        (await previewPeople(companyId, text)).map((r) => ({
                          ...r,
                          include: true,
                        })),
                      ),
                    )
                  }
                >
                  Preview
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
