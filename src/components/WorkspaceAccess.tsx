"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { requestEvidence } from "@/lib/evidence-api";
import type { WorkspaceRole } from "@/lib/schemas";

import { EvidenceWorkspace } from "./EvidenceWorkspace";
import { z } from "zod";
const newSession = z.object({ role: z.literal("client"), returnCode: z.string().length(64) });

type Role = WorkspaceRole | null;
type Session = { role: Role };

const sessionSchema = {
  safeParse(body: unknown): { success: true; data: Session } | { success: false } {
    if (!body || typeof body !== "object" || !("role" in body)) return { success: false };
    const { role } = body;
    if (role !== null && role !== "client" && role !== "manager") return { success: false };
    return { success: true, data: { role } };
  },
};

export function WorkspaceAccess({ dashboard }: { dashboard?: WorkspaceRole }) {
  const [role, setRole] = useState<Role>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [returnCode, setReturnCode] = useState("");
  const [generation, setGeneration] = useState(0);
  const [code, setCode] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const session = await requestEvidence("/api/session", sessionSchema, "Could not check workspace access. Try again.", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!controller.signal.aborted) setRole(session.role);
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Could not check workspace access. Try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    });

    function clearOnSignOut(event: StorageEvent) {
      if (event.key === "evidence-workspace-signed-out") {
        controller.abort();
        setLoading(false);
        setReturnCode("");
        setGeneration(value => value + 1);
        setRole(null);
      }
    }
    window.addEventListener("storage", clearOnSignOut);
    return () => {
      controller.abort();
      window.removeEventListener("storage", clearOnSignOut);
    };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const session = await requestEvidence("/api/session", sessionSchema, "Could not sign in. Try again.", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, expectedRole: dashboard }),
      });
      setCode("");
      setRole(session.role);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await requestEvidence("/api/session", sessionSchema, "Could not sign out. Try again.", { method: "DELETE" });
      setReturnCode("");
      setGeneration(value => value + 1);
      setRole(null);
      try { localStorage.setItem("evidence-workspace-signed-out", String(Date.now())); } catch { /* Storage may be disabled. */ }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    if (loading || busy) throw new Error("Please wait a moment and try again.");
    setBusy(true);
    setError("");
    try {
      const session = await requestEvidence("/api/session", newSession, "Could not start a workspace. Try again.", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", consent: true }),
      });
      setReturnCode(session.returnCode);
      setCode("");
      setRole(session.role);
    } finally {
      setBusy(false);
    }
  }

  if (dashboard) {
    const manager = dashboard === "manager";
    const allowed = role === dashboard;
    const other = manager ? "/dashboard" : "/manager";
    return (
      <div className={allowed ? "desk" : "desk desk-guest"} id="workspace">
        <a className="skip-link" href="#desk-main">Skip to dashboard</a>
        <header className="desk-top">
          <div className="desk-wrap">
            <Link href="/" className="desk-logo"><i aria-hidden="true" />Evidence Mapper</Link>
            <nav aria-label="Account">
              {role ? <button type="button" disabled={busy} onClick={signOut}>Sign out</button>
                : <Link href={other}>{manager ? "Applicant access" : "Manager login"}</Link>}
            </nav>
          </div>
        </header>
        <main id="desk-main" tabIndex={-1}>
          <section data-screen="free" aria-label={manager ? "Case manager dashboard" : "Applicant dashboard"}>
          <div className={allowed ? "wrap desk-wrap" : "wrap desk-wrap desk-login"}>
          {allowed ? <>
            {error && <p role="alert" className="form-error">{error}</p>}
            <EvidenceWorkspace key={generation} dashboard accessRole={role} checkingSession={loading}
              onSignOut={signOut} onStart={start} signInPanel={null} />
          </> : (
            <>
              <div className="desk-intro hero-text">
                <p className="desk-label">EB-1A / {manager ? "Case manager" : "Applicant"}</p>
                <h1>{manager ? "Review applicant evidence" : "Your EB-1A evidence workspace"}</h1>
                <p>{manager ? "Find cases waiting more than 24 hours, check supporting records and leave feedback for applicants." :
                  "Track achievements across the 10 criteria, check which documents you still need and read your case manager’s feedback."}</p>
                {!manager && <Link href="/#workspace">Start a new assessment →</Link>}
              </div>
              <div className="desk-paper desk-access">
                {loading ? <p role="status">Checking your session…</p> : role ? <>
                  <h2>Another dashboard is open</h2>
                  <p>Sign out to switch roles, or return to your current dashboard.</p>
                  <Link href={other}>Return to dashboard →</Link>
                </> : (
                  <form onSubmit={signIn} className="access-form" aria-labelledby="desk-signin">
                    <strong id="desk-signin">{manager ? "Manager sign-in" : "Applicant sign-in"}</strong>
                    <label htmlFor="desk-code">{manager ? "Manager access code" : "Private return code"}</label>
                    <input id="desk-code" type="password" required maxLength={80} autoComplete="off"
                      value={code} onChange={event => setCode(event.target.value)} />
                    <p>Keep this code private. Anyone with it can open {manager ? "the review queue" : "your submissions"}.</p>
                    <button disabled={busy} className="button button-primary">{busy ? "Signing in…" : "Open dashboard"}</button>
                    <details className="desk-help">
                      <summary>Where can I find my code?</summary>
                      <p>{manager ? "Use the manager code issued when your workspace was created. Ask your administrator for a new one if you’ve lost it." :
                        "After your first submission, open “Save your private code to return later” on the assessment page. If you already left that session, check where you saved the code."}</p>
                    </details>
                  </form>
                )}
                {error && <p role="alert" className="form-error">{error}</p>}
              </div>
            </>
          )}
          </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <>
      {error && <p className="form-error" role="alert">{error}</p>}
      {returnCode && (
        <details className="return-code">
          <summary>Save your private code to return later</summary>
          <p>Copy this code before you leave. Anyone with it can open your entries.</p>
          <input aria-label="Private return code" type="text" readOnly value={returnCode} onFocus={event => event.target.select()} />
        </details>
      )}
      <EvidenceWorkspace
        key={generation}
        checkingSession={loading}
        accessRole={role}
        onStart={start}
        onSignOut={signOut}
        signInPanel={
          <div className="return-code dashboard-links">
            <Link href="/dashboard">Continue my assessment →</Link>
            <Link href="/manager">Manager login</Link>
          </div>
        }
      />
    </>
  );
}
