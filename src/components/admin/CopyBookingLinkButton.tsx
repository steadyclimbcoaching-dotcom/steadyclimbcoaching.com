"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Copies the public booking link (the site's booking section) so Richard
// can paste it into a DM, text or bio. Built from the current origin, so it
// is right on the live domain and on preview deployments alike.
export default function CopyBookingLinkButton({
  showLabel = false,
  variant = "ghost",
}: {
  /** Always show the words, not just from wide screens up. */
  showLabel?: boolean;
  variant?: "ghost" | "outline";
} = {}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}/#book`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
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
    <Button type="button" variant={variant} size="sm" onClick={copy} aria-label={copied ? "Booking link copied" : "Copy booking link"}>
      {copied ? <Check /> : <Link2 />}
      <span className={showLabel ? undefined : "hidden xl:inline"}>{copied ? "Copied" : "Copy booking link"}</span>
    </Button>
  );
}
