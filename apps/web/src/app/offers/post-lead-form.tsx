"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  previewHiringPost,
  saveHiringPost,
  type PostPreviewView,
  type PostSaveInput,
} from "./import-actions";

type Action = PostSaveInput["roles"][number]["action"];
interface RoleDraft {
  title: string;
  location: string | null;
  applyUrl: string | null;
  knownOfferId: number | null;
  action: Action;
}

const TARGET_LABELS: Record<string, string> = {
  researching: "researching",
  contacted: "contacted",
  in_process: "in process",
  parked: "parked",
};

/**
 * Offers → Import → "From a post" (linkedin-post-leads): paste a hiring post, check what Job
 * Radar read, then save offers, the company as a target, or both. The link is only stored.
 */
export function PostLeadForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [preview, setPreview] = useState<PostPreviewView | null>(null);
  const [company, setCompany] = useState("");
  const [roles, setRoles] = useState<RoleDraft[]>([]);
  const [addTarget, setAddTarget] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const kept = roles.filter((r) => r.action !== "skip" && r.title.trim()).length;
  // The target option is required when no role is saved (target-companies spec).
  const targetRequired = kept === 0;

  const read = () =>
    start(async () => {
      setError(null);
      const r = await previewHiringPost({ text, link });
      if (!r.ok) return void setError(r.error);
      setPreview(r.preview);
      setCompany(r.preview.company?.name ?? "");
      setRoles(r.preview.roles.map((x) => ({ ...x, action: "offer" })));
      setAddTarget(true);
    });

  const save = () =>
    start(async () => {
      setError(null);
      const r = await saveHiringPost({
        // The same text the preview read: at most 12,000 characters (A-0064 review).
        text: text.trim().slice(0, 12_000),
        link: preview?.link ?? null,
        company: { name: company.trim(), website: preview?.company?.website ?? null },
        roles: roles.map(({ title, location, applyUrl, action }) => ({
          title: title.trim(),
          location,
          applyUrl,
          action,
        })),
        addTarget: addTarget || targetRequired,
      });
      if (!r.ok) return void setError(r.error);
      toast.success(r.message);
      for (const e of r.errors) toast.error(`${e.title}: ${e.error}`);
      onDone();
      router.push(
        r.offerIds.length === 1 ? `/offers/${r.offerIds[0]}` : `/companies/${r.companyId}`,
      );
    });

  if (!preview)
    return (
      <>
        <p className="mb-4 text-sm text-muted-foreground">
          Paste the text of a &ldquo;we are hiring&rdquo; post, for example from LinkedIn. Job Radar
          reads the text you paste with Claude; it never opens the post or LinkedIn.
        </p>
        <form
          className="space-y-4"
          aria-label="Add from a hiring post"
          onSubmit={(e) => {
            e.preventDefault();
            read();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="post-text">Post text</Label>
            <Textarea
              id="post-text"
              rows={6}
              className="max-h-64 overflow-y-auto"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Select the whole post, copy it and paste it here."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="post-link">Post link (optional, kept for reference)</Label>
            <Input
              id="post-link"
              type="url"
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://www.linkedin.com/posts/…"
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={pending || !text.trim()}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {pending ? "Reading the post…" : "Read the post"}
            </Button>
          </DialogFooter>
        </form>
      </>
    );

  const known = preview.company?.known ?? null;
  return (
    <form
      className="space-y-4"
      aria-label="Hiring post preview"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="post-company">Company</Label>
        <Input
          id="post-company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="The post names no company: type it"
        />
        <p className="text-xs text-muted-foreground" data-testid="post-company-match">
          {known && company.trim() === preview.company?.name ? (
            <>
              {known.name}: in Job Radar
              {known.targetStatus ? ` (target, ${TARGET_LABELS[known.targetStatus]})` : ""}
            </>
          ) : company.trim() ? (
            `${company.trim()}: new`
          ) : null}
        </p>
        {preview.otherCompanies ? (
          <p className="text-xs text-muted-foreground">
            The post names roles at more than one company; only the first is shown.
          </p>
        ) : null}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Roles in the post</legend>
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            The post names no role. Save the company as a target to follow it up.
          </p>
        ) : (
          <ul className="space-y-3">
            {roles.map((r, i) => (
              <li key={i} className="space-y-1.5 rounded-md border p-2" data-testid="post-role">
                <Input
                  aria-label={`Role ${i + 1} title`}
                  value={r.title}
                  onChange={(e) =>
                    setRoles((all) =>
                      all.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)),
                    )
                  }
                />
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {r.location ? <span>{r.location}</span> : null}
                  {r.knownOfferId && r.title === preview.roles[i]?.title ? (
                    <Badge variant="secondary">
                      <Link href={`/offers/${r.knownOfferId}`}>
                        Already in Job Radar: saving reuses it
                      </Link>
                    </Badge>
                  ) : null}
                </div>
                <select
                  aria-label={`What to do with ${r.title || `role ${i + 1}`}`}
                  className="h-8 w-full rounded-md border bg-background px-2 text-sm"
                  value={r.action}
                  onChange={(e) =>
                    setRoles((all) =>
                      all.map((x, j) => (j === i ? { ...x, action: e.target.value as Action } : x)),
                    )
                  }
                >
                  <option value="offer">Add as offer</option>
                  {r.applyUrl ? <option value="link">Add from its link</option> : null}
                  <option value="skip">Skip</option>
                </select>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Checkbox
            id="post-target"
            checked={addTarget || targetRequired}
            disabled={targetRequired}
            onCheckedChange={(v) => setAddTarget(v === true)}
          />
          <Label htmlFor="post-target">Add the company as a target</Label>
        </div>
        {targetRequired ? (
          <p className="text-xs text-muted-foreground">
            Required when no role is added as an offer.
          </p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={pending} onClick={() => setPreview(null)}>
          Back
        </Button>
        <Button type="submit" disabled={pending || !company.trim()}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {pending ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}
