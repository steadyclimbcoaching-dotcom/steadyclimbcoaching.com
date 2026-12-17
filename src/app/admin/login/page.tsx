"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BRAND, IS_DEMO } from "@/lib/brand";

// Two-step sign-in: password (api/admin/login), then a 6-digit
// authenticator code or a backup code (api/admin/login/verify). A login
// with no authenticator yet goes through setup first: scan the QR code,
// confirm one code, then save the backup codes shown once.
type Step =
  | { kind: "password" }
  | { kind: "code" }
  | { kind: "setup"; qr: string; secret: string; account: string }
  | { kind: "backup"; codes: string[] };

const BUTTON =
  "inline-flex items-center justify-center rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60";

const ERRORS: Record<string, string> = {
  "invalid password": "Incorrect password.",
  "invalid code": "That code didn't work. Check your authenticator app and try again.",
  locked: "Too many attempts. Try again in 15 minutes.",
  expired: "That took too long. Start again with your password.",
};

export default function AdminLoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  }

  function fail(data: { error?: string }) {
    setError(ERRORS[data.error ?? ""] ?? "Something went wrong. Please try again.");
    if (data.error === "expired") {
      setStep({ kind: "password" });
      setCode("");
    }
    setSubmitting(false);
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { ok, data } = await post("/api/admin/login", { password });
    if (!ok) return fail(data);
    if (data.next === "setup") {
      const res = await fetch("/api/admin/login/setup");
      const setup = await res.json().catch(() => ({}));
      if (!res.ok) return fail(setup);
      setStep({ kind: "setup", qr: setup.qr, secret: setup.secret, account: setup.account });
    } else {
      setStep({ kind: "code" });
    }
    setPassword("");
    setSubmitting(false);
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { ok, data } = await post("/api/admin/login/verify", { code });
    if (!ok) return fail(data);
    if (data.backupCodes) {
      setStep({ kind: "backup", codes: data.backupCodes });
      setSubmitting(false);
      return;
    }
    enterDashboard();
  }

  function enterDashboard() {
    router.push("/admin");
    router.refresh();
  }

  const codeInput = (label: string, allowBackup: boolean) => (
    <form onSubmit={submitCode} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-sm text-text-secondary">
        {label}
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          inputMode={allowBackup ? "text" : "numeric"}
          autoComplete="one-time-code"
          autoFocus
          placeholder={allowBackup ? "123456 or backup code" : "123456"}
          required
          maxLength={20}
          className="input tracking-widest"
        />
      </label>
      {error && <p className="font-body text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={submitting} className={BUTTON}>
        {submitting ? "Checking…" : "Continue"}
      </button>
    </form>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-6 py-32">
      <div className="admin-card w-full max-w-sm p-8">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
          {BRAND.initials}
        </span>
        <p className="mt-4 text-sm text-text-muted">{BRAND.name}</p>

        {IS_DEMO && (
          <>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">Demo admin</h1>
            <p className="mt-2 text-sm text-text-muted">
              See what {BRAND.ownerFirstName} sees: bookings, clients, payments and the dashboard. Everything here is
              sample data and resets every day, so click around freely.
            </p>
            <form action="/api/admin/login/demo" method="post" className="mt-8">
              <button type="submit" className={`${BUTTON} w-full`}>
                Open the demo admin
              </button>
            </form>
          </>
        )}

        {!IS_DEMO && step.kind === "password" && (
          <>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">Admin</h1>
            <form onSubmit={submitPassword} className="mt-8 flex flex-col gap-4">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete="current-password"
                required
                className="input"
              />
              {error && <p className="font-body text-sm text-destructive">{error}</p>}
              <button type="submit" disabled={submitting} className={BUTTON}>
                {submitting ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </>
        )}

        {step.kind === "code" && (
          <>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">Enter your code</h1>
            <p className="mt-2 text-sm text-text-muted">
              Open your authenticator app and enter the 6-digit code for {BRAND.name}. Lost your phone? Use one of your
              backup codes instead.
            </p>
            {codeInput("Code", true)}
          </>
        )}

        {step.kind === "setup" && (
          <>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">Set up two-step sign-in</h1>
            <ol className="mt-3 flex list-decimal flex-col gap-1 pl-5 text-sm text-text-muted">
              <li>Install an authenticator app (Google Authenticator, 1Password, Authy).</li>
              <li>Scan this QR code with it.</li>
              <li>Enter the 6-digit code it shows.</li>
            </ol>
            {/* eslint-disable-next-line @next/next/no-img-element -- a one-off data: URL, nothing for next/image to optimize */}
            <img src={step.qr} alt={`QR code to add ${step.account} to your authenticator app`} width={220} height={220} className="mx-auto mt-5 rounded bg-white" />
            <p className="mt-3 text-center text-xs text-text-muted">
              Can&rsquo;t scan? Enter this key instead:
              <br />
              <code className="text-sm tracking-wider text-text-primary">{step.secret}</code>
            </p>
            {codeInput("Code from the app", false)}
          </>
        )}

        {step.kind === "backup" && (
          <>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">Save your backup codes</h1>
            <p className="mt-2 text-sm text-text-muted">
              If you lose your phone, each of these signs you in once. Store them in a password manager. They won&rsquo;t
              be shown again.
            </p>
            <ul className="mt-5 grid grid-cols-2 gap-2 rounded border border-border p-4 font-mono text-sm text-text-primary">
              {step.codes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(step.codes.join("\n"))}
              className="mt-3 text-sm text-text-secondary underline underline-offset-4"
            >
              Copy codes
            </button>
            <label className="mt-5 flex items-start gap-2 text-sm text-text-secondary">
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="mt-1" />
              I&rsquo;ve saved these codes somewhere safe.
            </label>
            <button type="button" disabled={!saved} onClick={enterDashboard} className={`${BUTTON} mt-5 w-full`}>
              Continue to dashboard
            </button>
          </>
        )}
      </div>
    </div>
  );
}
