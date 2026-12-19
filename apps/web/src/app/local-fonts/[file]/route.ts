import { readFileSync } from "node:fs";
import { dataDir } from "@job-radar/db";
import { switzerFileFor } from "@/lib/fonts";

// Serves the owner's own Switzer files from the git-ignored data folder (redesign D7). Only the
// two known file names are served; anything else, or a missing file, is a 404.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const path = switzerFileFor(dataDir(), (await params).file);
  if (!path) return new Response("Not found", { status: 404 });
  return new Response(readFileSync(path), {
    headers: { "Content-Type": "font/woff2", "Cache-Control": "private, max-age=86400" },
  });
}
