"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ClaudeDesktopConfig } from "@/lib/claude-desktop";

/** Settings → General → Claude Desktop (mcp-server D6): the configuration to paste. */
export function ClaudeDesktopCard({ config }: { config: ClaudeDesktopConfig }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(config.json);
      setCopied(true);
      toast.success("Configuration copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy; select the text and copy it");
    }
  };
  return (
    <Card data-testid="claude-desktop">
      <CardHeader>
        <CardTitle>Claude Desktop</CardTitle>
        <CardDescription>
          Lets Claude Desktop read your offers, pipeline and response patterns, and shortlist,
          dismiss, add notes, move stages or mark offers applied in Job Radar. It runs on this Mac
          with no network port, never applies or sends anything on a company&apos;s site, starts no
          model calls, and shows people by name and role only.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {config.mode === "docker" ? (
          <p data-testid="claude-desktop-docker">
            Job Radar is running in Docker, and Claude Desktop cannot start a server inside a
            container. Run the server from a source checkout instead: in the repository, run{" "}
            <code>pnpm install</code>, then add a <code>job-radar</code> server to Claude Desktop
            with the command <code>pnpm</code> and the arguments{" "}
            <code>--silent --dir &lt;repository&gt; --filter @job-radar/worker mcp</code>, and{" "}
            <code>JOB_RADAR_DATA_DIR</code> set to the folder Docker mounts as{" "}
            <code>/app/data</code>.
          </p>
        ) : (
          <>
            <ol className="list-decimal space-y-1 pl-5">
              <li>
                In Claude Desktop, open Settings → Developer → <strong>Edit Config</strong>.
              </li>
              <li>
                Add this to <code>claude_desktop_config.json</code> (merge it into{" "}
                <code>mcpServers</code> if you already have servers), then restart Claude Desktop.
              </li>
            </ol>
            <div className="relative">
              <pre
                className="max-h-72 overflow-auto rounded-md border bg-muted/40 p-3 pr-12 text-xs"
                aria-label="Claude Desktop configuration"
              >
                {config.json}
              </pre>
              <Button
                variant="outline"
                size="sm"
                className="absolute top-2 right-2"
                onClick={() => void copy()}
                aria-label="Copy configuration"
              >
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              </Button>
            </div>
            {config.mode === "source" ? (
              <p className="text-xs text-muted-foreground">
                From source: if Claude Desktop cannot find <code>pnpm</code> or <code>node</code>,
                replace <code>pnpm</code> with the full path that <code>which pnpm</code> prints and
                add <code>&quot;PATH&quot;</code> to <code>env</code> with the folder of{" "}
                <code>which node</code>.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                If you move Job Radar to another folder, copy this again.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
