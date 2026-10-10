"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Copies a client-specific link (e.g. their questionnaire) so Richard can
// text or email it himself — useful while email isn't set up, or as a nudge.
export default function CopyLinkButton({ url, label = "Copy link" }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard blocked (non-HTTPS, permissions) — fall back to a prompt-free selection.
      const input = document.createElement("textarea");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} className="h-7 px-2 text-xs">
      {copied ? <Check /> : <Link2 />}
      {copied ? "Copied" : label}
    </Button>
  );
}
