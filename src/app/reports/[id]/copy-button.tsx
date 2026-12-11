"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  }

  return (
    <div className="flex items-center gap-3">
      <span role="status" className="text-sm text-muted">
        {result === "copied" && "Copied. Paste it into the Jira description."}
        {result === "failed" && "Copy failed. Your browser blocked clipboard access."}
      </span>
      <button
        type="button"
        onClick={copy}
        className="rounded-lg bg-accent px-4 py-2 font-medium text-accent-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Copy for Jira
      </button>
    </div>
  );
}
