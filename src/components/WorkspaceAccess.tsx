"use client";

import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { requestEvidence } from "@/lib/evidence-api";
import type { WorkspaceRole } from "@/lib/schemas";

const EvidenceWorkspace = lazy(() => import("./EvidenceWorkspace").then(({ EvidenceWorkspace }) => ({ default: EvidenceWorkspace })));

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

export function WorkspaceAccess() {
  const [role, setRole] = useState<Role>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
        body: JSON.stringify({ code }),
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
      setRole(null);
      try { localStorage.setItem("evidence-workspace-signed-out", String(Date.now())); } catch { /* Storage may be disabled. */ }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const accessPanel = (
    <div className="workspace-content grid grid--top access-split">
      <section className="panel access-panel span-5" aria-labelledby="access-heading">
        <div className="panel-heading">
          <h3 id="access-heading">Open your evidence workspace</h3>
          <p>Use the access code issued for your workspace.</p>
        </div>
        {loading || role ? <p className="access-form-placeholder" role="status">{loading ? "Checking workspace access…" : "Loading evidence workspace…"}</p> : (
          <form onSubmit={signIn}>
            <label className="field-label" htmlFor="access-code">Workspace access code</label>
            <input
              id="access-code"
              type="password"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={code}
              maxLength={80}
              required
              onChange={(event) => setCode(event.target.value)}
            />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
        )}
      </section>

      <div className="panel access-preview span-6 start-7">
        <div className="stage stage--fade-b">
          <div className="at-rise fit" style={{ ["--ax" as string]: "24px", ["--fit-max" as string]: "430px" }}>
            <div className="ui ui-panel ui-checks" data-ui="checklist" data-ui-still="">
              <div className="ui-checks__head">
                <div className="ui-title">10 EB-1A workspace criteria</div>
                <span className="ui-spacer" />
                <div className="ui-meta" data-checks-count="">3 ready</div>
              </div>
              <div className="ui-checks__bar">
                <i data-checks-bar="" style={{ ["--k" as string]: "0.75" }} />
              </div>
              <ul className="ui-checks__list">
                <li className="ui-check is-done">
                  <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                  <span className="ui-check__label">Criterion 04 · Judging work of peers</span>
                </li>
                <li className="ui-check is-done">
                  <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                  <span className="ui-check__label">Criterion 06 · Authorship of articles</span>
                </li>
                <li className="ui-check is-done">
                  <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                  <span className="ui-check__label">Criterion 08 · Leading or critical role</span>
                </li>
                <li className="ui-check">
                  <span className="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5" /></svg></span>
                  <span className="ui-check__label">Criterion 05 · Original scientific contributions</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (!role) return accessPanel;

  return (
    <>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Suspense fallback={accessPanel}>
        <EvidenceWorkspace accessRole={role} onSignOut={signOut} />
      </Suspense>
    </>
  );
}
