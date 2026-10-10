"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidPixelId, type PixelKey } from "@/lib/marketingPixels";

export interface PixelFieldView {
  key: PixelKey;
  label: string;
  placeholder: string;
  help: string;
  envName: string;
  envValue: string | null; // set in Vercel env — used when the field is left empty
}

export default function PixelSettingsForm({
  fields,
  initial,
}: {
  fields: PixelFieldView[];
  initial: Partial<Record<PixelKey, string>>;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.key, initial[f.key] ?? ""])),
  );
  const [errors, setErrors] = useState<Partial<Record<PixelKey, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Same format check the server applies, shown as you type.
  const localError = (f: PixelFieldView) => {
    const v = values[f.key].trim();
    return v && !isValidPixelId(f.key, v) ? `Expected something like ${f.placeholder}` : undefined;
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setFormError(null);
    try {
      const res = await fetch("/api/admin/settings/pixels", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: values }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fieldErrors ?? {});
        setFormError(data.fieldErrors ? "Fix the highlighted IDs and save again." : "Couldn't save — try again.");
        return;
      }
      setErrors({});
      setSaved(true);
      router.refresh();
    } catch {
      setFormError("Couldn't save — check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      {fields.map((f) => {
        const error = errors[f.key] ?? localError(f);
        const id = `pixel-${f.key}`;
        return (
          <div key={f.key} className="grid gap-1.5">
            <Label htmlFor={id}>{f.label}</Label>
            <Input
              id={id}
              value={values[f.key]}
              onChange={(e) => {
                setValues((v) => ({ ...v, [f.key]: e.target.value }));
                setSaved(false);
              }}
              placeholder={f.envValue ? `${f.envValue} (from ${f.envName})` : f.placeholder}
              aria-invalid={!!error}
              aria-describedby={`${id}-help`}
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
            />
            <p id={`${id}-help`} className={`text-xs ${error ? "text-destructive" : "text-muted-foreground"}`}>
              {error ??
                (f.envValue && !values[f.key].trim()
                  ? `Using ${f.envValue} from the ${f.envName} environment variable. Enter an ID here to override it.`
                  : f.help)}
            </p>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-3 border-t pt-5">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save pixels"}
        </Button>
        {saved && (
          <span className="inline-flex items-center gap-1.5 text-sm text-primary">
            <CheckCircle2 className="size-4" />
            Saved — live on the site within about a minute.
          </span>
        )}
        {formError && <span className="text-sm text-destructive">{formError}</span>}
      </div>
    </form>
  );
}
