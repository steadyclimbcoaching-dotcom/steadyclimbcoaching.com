"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CheckCircle2, Lock, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  LIMITS,
  isRequiredBuiltIn,
  newQuestionId,
  type QuestionDef,
  type QuestionType,
  type QuestionnaireConfig,
} from "@/lib/questionnaireConfig";

const TYPE_LABELS: Record<QuestionType, string> = {
  short: "Short answer",
  long: "Long answer",
  choice: "Multiple choice",
};

const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function QuestionnaireEditor({ initial }: { initial: QuestionnaireConfig }) {
  const router = useRouter();
  const [config, setConfig] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(config) !== JSON.stringify(saved);

  // Unsaved-changes guard, as in the other content editors.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const customCount = config.questions.filter((q) => !q.builtIn).length;

  function update(id: string, patch: Partial<QuestionDef>) {
    setMessage(null);
    setConfig((c) => ({ ...c, questions: c.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) }));
  }
  function move(index: number, delta: number) {
    setMessage(null);
    setConfig((c) => {
      const qs = [...c.questions];
      const [q] = qs.splice(index, 1);
      qs.splice(index + delta, 0, q);
      return { ...c, questions: qs };
    });
  }
  function remove(id: string) {
    setMessage(null);
    setConfig((c) => ({ ...c, questions: c.questions.filter((q) => q.id !== id) }));
  }
  function add() {
    setMessage(null);
    setConfig((c) => ({
      ...c,
      questions: [...c.questions, { id: newQuestionId(), label: "", type: "short", required: false }],
    }));
  }

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/questionnaire-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ ok: false, text: data.error ?? "Couldn't save — try again." });
        return;
      }
      setSaved(config);
      setMessage({ ok: true, text: "Saved — live on the questionnaire now." });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: "Couldn't save — check your connection." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Heading</CardTitle>
          <CardDescription>Shown at the top of the form.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="q-title">Title</Label>
            <Input
              id="q-title"
              value={config.title}
              maxLength={LIMITS.title}
              onChange={(e) => setConfig((c) => ({ ...c, title: e.target.value }))}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="q-intro">Intro</Label>
            <textarea
              id="q-intro"
              value={config.intro}
              maxLength={LIMITS.intro}
              rows={2}
              onChange={(e) => setConfig((c) => ({ ...c, intro: e.target.value }))}
              className="rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </CardContent>
      </Card>

      {config.questions.map((q, i) => {
        const locked = isRequiredBuiltIn(q);
        return (
          <Card key={q.id} className={q.hidden ? "opacity-60" : undefined}>
            <CardContent className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="font-medium">Question {i + 1}</span>
                  {q.builtIn && (
                    <Badge variant="outline" className="gap-1">
                      <Lock className="size-3" />
                      Built-in
                    </Badge>
                  )}
                  {q.hidden && <Badge variant="outline">Hidden</Badge>}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Move down"
                    disabled={i === config.questions.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  {!q.builtIn && (
                    <Button variant="ghost" size="icon" aria-label="Delete question" onClick={() => remove(q.id)}>
                      <Trash2 className="text-destructive" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor={`label-${q.id}`}>Question</Label>
                <Input
                  id={`label-${q.id}`}
                  value={q.label}
                  maxLength={LIMITS.label}
                  placeholder="e.g. How did you hear about me?"
                  onChange={(e) => update(q.id, { label: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`help-${q.id}`}>Helper text (optional)</Label>
                <Input
                  id={`help-${q.id}`}
                  value={q.help ?? ""}
                  maxLength={LIMITS.help}
                  onChange={(e) => update(q.id, { help: e.target.value || undefined })}
                />
              </div>

              {!q.builtIn && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor={`type-${q.id}`}>Answer type</Label>
                    <select
                      id={`type-${q.id}`}
                      value={q.type}
                      className={selectClass}
                      onChange={(e) => {
                        const type = e.target.value as QuestionType;
                        update(q.id, { type, options: type === "choice" ? (q.options ?? ["", ""]) : undefined });
                      }}
                    >
                      {Object.entries(TYPE_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {q.type === "choice" && (
                    <div className="grid gap-1.5 sm:col-span-2">
                      <Label htmlFor={`options-${q.id}`}>Options — one per line (2–{LIMITS.options})</Label>
                      <textarea
                        id={`options-${q.id}`}
                        rows={4}
                        value={(q.options ?? []).join("\n")}
                        onChange={(e) => update(q.id, { options: e.target.value.split("\n").slice(0, LIMITS.options) })}
                        onBlur={() => update(q.id, { options: (q.options ?? []).map((o) => o.trim()).filter(Boolean) })}
                        className="rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={q.required}
                    disabled={locked || q.hidden}
                    onChange={(e) => update(q.id, { required: e.target.checked })}
                  />
                  Required
                </label>
                {q.builtIn && !locked && (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!!q.hidden}
                      onChange={(e) => update(q.id, { hidden: e.target.checked, required: e.target.checked ? false : q.required })}
                    />
                    Hide from the form
                  </label>
                )}
                {locked && (
                  <span className="text-xs text-muted-foreground">
                    Always shown and required — the dashboard and session prep rely on it.
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={add} disabled={customCount >= LIMITS.customQuestions}>
          <Plus />
          Add question
        </Button>
        <span className="text-xs text-muted-foreground">
          {customCount}/{LIMITS.customQuestions} custom questions · name, email, waiver and consent are always included.
        </span>
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <Button onClick={save} disabled={saving || !dirty}>
          {saving ? "Saving…" : "Save questionnaire"}
        </Button>
        {dirty && !message && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
        {message && (
          <span className={`inline-flex items-center gap-1.5 text-sm ${message.ok ? "text-primary" : "text-destructive"}`}>
            {message.ok && <CheckCircle2 className="size-4" />}
            {message.text}
          </span>
        )}
      </div>
    </div>
  );
}
