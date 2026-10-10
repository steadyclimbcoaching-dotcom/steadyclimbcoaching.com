"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { FieldSchema } from "@/lib/fieldSchema";

type ObjectRecord = Record<string, unknown>;

// Generic, schema-driven form for editing one block instance (or the one
// remaining non-block config, pricing_config) — one component instead of a
// bespoke editor per type, since every type's fields reduce to the same
// handful of input shapes. Saves via /api/admin/blocks/[blockId] for block
// instances, or /api/admin/sections/[sectionKey] for pricing_config —
// exactly one of the two ids is passed by the caller.
export default function SectionEditor({
  blockId,
  sectionKey,
  schema,
  initialContent,
  defaultContent,
  variants,
  currentVariant = null,
  isAgency = false,
}: {
  blockId?: number;
  sectionKey?: string;
  schema: FieldSchema[];
  initialContent: ObjectRecord;
  defaultContent: unknown;
  variants?: { key: string; label: string }[];
  currentVariant?: string | null;
  isAgency?: boolean;
}) {
  const endpoint = blockId !== undefined ? `/api/admin/blocks/${blockId}` : `/api/admin/sections/${sectionKey}`;

  const [values, setValues] = useState<ObjectRecord>(initialContent);
  const [savedSnapshot, setSavedSnapshot] = useState<ObjectRecord>(initialContent);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [variant, setVariant] = useState(currentVariant);
  const [variantSaving, setVariantSaving] = useState(false);

  const isDirty = JSON.stringify(values) !== JSON.stringify(savedSnapshot);

  // Unsaved-changes guard — a content edit is easy to lose by accidentally
  // navigating away mid-form, with no undo once that happens.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  function setField(key: string, value: unknown) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  function resetToDefault() {
    setValues(structuredClone(defaultContent) as ObjectRecord);
    setSaved(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: values }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error ?? "Failed to save");
        return;
      }
      setSavedSnapshot(values);
      setSaved(true);
    } catch {
      setError("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function changeVariant(newVariant: string) {
    setVariantSaving(true);
    setError(null);
    const previous = variant;
    setVariant(newVariant);
    const res = await fetch(endpoint, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variant: newVariant }),
    });
    setVariantSaving(false);
    if (!res.ok) {
      setVariant(previous);
      setError("Failed to change the layout variant — please try again.");
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-8">
      {variants && variants.length > 0 && isAgency && (
        <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
          Layout variant
          <select
            className="input"
            value={variant ?? ""}
            disabled={variantSaving}
            onChange={(e) => changeVariant(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.key} value={v.key}>{v.label}</option>
            ))}
          </select>
        </label>
      )}

      {schema.map((field) => (
        <FieldEditor
          key={field.key}
          field={field}
          value={values[field.key]}
          onChange={(v) => setField(field.key, v)}
        />
      ))}

      {error && <p className="font-body text-sm text-destructive">{error}</p>}
      {saved && <p className="font-body text-sm text-primary">Saved.</p>}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center rounded-md bg-primary px-8 py-4 text-base font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={resetToDefault} className="admin-btn-secondary px-4 py-2 font-body text-sm">
          Reset to default
        </button>
      </div>
    </form>
  );
}

function FieldEditor({
  field,
  value,
  onChange,
  defaultUrl,
}: {
  field: FieldSchema;
  value: unknown;
  onChange: (value: unknown) => void;
  // Preview-only override for "image" fields inside an object-list, where
  // the right default varies by array index (see ObjectListFieldEditor) —
  // falls back to the field's own static defaultUrl otherwise.
  defaultUrl?: string;
}) {
  if (field.type === "text") {
    return (
      <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
        {field.label}
        <input
          className="input"
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    );
  }

  if (field.type === "textarea") {
    return (
      <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
        {field.label}
        <textarea
          className="input"
          rows={3}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    );
  }

  if (field.type === "number") {
    return (
      <label className="flex flex-col gap-2 font-body text-sm text-text-secondary">
        {field.label}
        <input
          type="number"
          className="input"
          value={typeof value === "number" ? value : 0}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </label>
    );
  }

  if (field.type === "string-list") {
    const items: string[] = Array.isArray(value) ? (value as string[]) : [];
    // exactLength fields (e.g. Hero's 3 plan steps) enforce a fixed count —
    // no add/remove, only editing each item's text — matching the same
    // constraint the server now rejects a save for (adminSectionSchemas.ts).
    const isFixedLength = field.exactLength !== undefined;
    return (
      <div>
        <p className="font-body text-sm text-text-secondary">{field.label}</p>
        <div className="mt-2 flex flex-col gap-2">
          {items.map((item, i) => (
            <div key={i} className="flex gap-2">
              <textarea
                className="input flex-1"
                rows={2}
                value={item}
                onChange={(e) => {
                  const next = [...items];
                  next[i] = e.target.value;
                  onChange(next);
                }}
              />
              {!isFixedLength && (
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, idx) => idx !== i))}
                  className="admin-btn-danger self-start px-3 py-1.5 font-body text-sm"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        {!isFixedLength && (
          <button
            type="button"
            onClick={() => onChange([...items, ""])}
            className="admin-btn-secondary mt-2 px-3 py-1.5 font-body text-sm"
          >
            + Add
          </button>
        )}
      </div>
    );
  }

  if (field.type === "image") {
    return (
      <ImageFieldEditor
        field={field}
        value={value}
        onChange={onChange}
        defaultUrl={defaultUrl ?? field.defaultUrl}
      />
    );
  }

  // object-list
  const items: ObjectRecord[] = Array.isArray(value) ? (value as ObjectRecord[]) : [];
  const blankItem: ObjectRecord = Object.fromEntries(
    field.itemFields.map((f) => [f.key, f.type === "number" ? 0 : ""]),
  );

  function moveItem(i: number, direction: "up" | "down") {
    const j = direction === "up" ? i - 1 : i + 1;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  return (
    <div>
      <p className="font-body text-sm font-semibold text-text-primary">{field.label}</p>
      <div className="mt-3 flex flex-col gap-6">
        {items.map((item, i) => (
          <div key={i} className="admin-card flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between">
              <span className="admin-badge admin-badge-neutral">Entry {i + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveItem(i, "up")}
                  disabled={i === 0}
                  aria-label="Move up"
                  className="admin-btn-secondary px-2 py-1 font-body text-sm disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveItem(i, "down")}
                  disabled={i === items.length - 1}
                  aria-label="Move down"
                  className="admin-btn-secondary px-2 py-1 font-body text-sm disabled:opacity-30"
                >
                  ↓
                </button>
              </div>
            </div>
            {field.itemFields.map((f) => (
              <FieldEditor
                key={f.key}
                field={f}
                value={item[f.key]}
                defaultUrl={
                  f.type === "image" && f.defaultUrls
                    ? f.defaultUrls[i % f.defaultUrls.length]
                    : undefined
                }
                onChange={(v) => {
                  const next = items.map((it, idx) => (idx === i ? { ...it, [f.key]: v } : it));
                  onChange(next);
                }}
              />
            ))}
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Remove this entry? This can't be undone once saved."))
                  onChange(items.filter((_, idx) => idx !== i));
              }}
              className="admin-btn-danger self-start px-3 py-1.5 font-body text-sm"
            >
              Remove this entry
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...items, blankItem])}
        className="admin-btn-secondary mt-3 px-4 py-2 font-body text-sm"
      >
        + Add entry
      </button>
    </div>
  );
}

function ImageFieldEditor({
  field,
  value,
  onChange,
  defaultUrl,
}: {
  field: Extract<FieldSchema, { type: "image" }>;
  value: unknown;
  onChange: (value: unknown) => void;
  defaultUrl?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentUrl = typeof value === "string" && value ? value : null;

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("slot", field.key);
      if (currentUrl) formData.append("previousUrl", currentUrl);

      const res = await fetch("/api/admin/upload-photo", { method: "POST", body: formData });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Upload failed");
        return;
      }
      onChange(data.url);
    } catch {
      setError("Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <p className="font-body text-sm text-text-secondary">{field.label}</p>
      <p className="mt-1 font-body text-xs text-text-muted">
        Recommended: {field.recommendedSize}
      </p>

      {(currentUrl || defaultUrl) && (
        <div className="relative mt-3 h-40 w-32 overflow-hidden border border-text-muted/20">
          <Image src={currentUrl ?? defaultUrl!} alt="" fill sizes="128px" className="object-cover" />
        </div>
      )}
      {!currentUrl && (
        <p className="mt-2 font-body text-xs text-text-muted">
          Using the default stock photo — upload one to replace it.
        </p>
      )}

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={uploading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
        className="mt-3 cursor-pointer font-body text-sm text-text-secondary file:mr-3 file:cursor-pointer file:rounded-sm file:border file:border-text-muted/45 file:bg-transparent file:px-3 file:py-1.5 file:font-body file:text-sm file:text-text-secondary file:transition-colors hover:file:border-text-primary hover:file:text-text-primary disabled:cursor-not-allowed disabled:opacity-60 disabled:file:cursor-not-allowed"
      />
      {uploading && <p className="mt-1 font-body text-xs text-text-muted">Uploading…</p>}
      {error && <p className="mt-1 font-body text-xs text-destructive">{error}</p>}
    </div>
  );
}
