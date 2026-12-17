import { useEffect, useState } from "react";
import type { EvidenceEntryDTO } from "@/lib/schemas";
import { screenDraft } from "@/lib/screening";
import type { view } from "@/lib/verification";

type Row = Omit<ReturnType<typeof view>, "expiresAt" | "history"> & {
  expiresAt: string;
  history: { event: string; at: string }[];
};
const labels: Record<string, string> = {
  review: "Awaiting manager approval",
  queued: "Invitation queued",
  pending: "Awaiting employer response",
  expired: "Expired",
  revoked: "Withdrawn",
  confirmed: "Confirmed",
  corrected: "Correction proposed",
  declined: "Declined",
  blocked: "Delivery stopped",
};

export function useVerifications(refresh: unknown) {
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/verifications", { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data: Row[] = await r.json();
        if (!controller.signal.aborted) {
          setRows(Object.fromEntries(data.map((row) => [row.id, row])));
          setError("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Refresh to load employer requests.");
      });
    return () => controller.abort();
  }, [refresh]);
  return { rows, error, update: (row: Row) => setRows((old) => ({ ...old, [row.id]: row })) };
}

export function Verification({
  entry,
  manager,
  store,
}: {
  entry: EvidenceEntryDTO;
  manager: boolean;
  store: ReturnType<typeof useVerifications>;
}) {
  const row = store.rows[entry.id];
  const [recipient, setRecipient] = useState("");
  const [claim, setClaim] = useState(entry.contribution || entry.achievementText);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const review = screenDraft(claim);
  const editable = !row || ["expired", "revoked"].includes(row.status);
  async function act(action: "approve" | "consent" | "revoke") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: entry.id,
          action,
          ...(action === "consent"
            ? { previous: row?.revision, recipient, claim: review?.summary, consent: agree }
            : { revision: row.revision }),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      store.update(data);
      setAgree(false);
      setRecipient(data.recipient);
      setClaim(data.claim);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed. Refresh and retry.");
    } finally {
      setBusy(false);
    }
  }
  if (entry.demoEntry || (manager && !row && !store.error)) return null;
  return (
    <section className="my-5 em-grid min-w-0 gap-3 rounded-xl bg-mist p-5 text-sm text-ink wrap-anywhere">
      <h3 className="text-lg font-semibold">Employer verification</h3>
      {store.error && <p role="alert">{store.error}</p>}
      {row && (
        <>
          <strong role="status" className="text-lagoon">
            {labels[row.status]}
          </strong>
          <ol
            aria-label="Verification progress"
            className="m-0 em-grid list-none gap-2 p-0 text-xs sm:grid-cols-3"
          >
            {["Applicant consent", "Manager approval", "Employer reply"].map((label, index) => {
              const complete =
                index === 0 ||
                (index === 1 ? row.approved : ["confirmed", "corrected", "declined"].includes(row.status));
              return (
                <li
                  key={label}
                  className={
                    complete
                      ? "border-0 border-l-2 border-solid border-lagoon pl-2 font-semibold text-lagoon"
                      : "border-0 border-l-2 border-solid border-slate-300 pl-2 text-slate-600"
                  }
                >
                  {complete ? "✓ " : index + 1 + ". "}
                  {label}
                </li>
              );
            })}
          </ol>
          <div>{row.recipient}</div>
          <p className="whitespace-pre-wrap">{row.claim}</p>
          {row.correction && (
            <p>
              <strong>Employer correction</strong> · {row.correction}
            </p>
          )}
          {manager && (
            <p>
              Check the respondent’s authority before relying on the reply. The code verifies mailbox access
              only.
            </p>
          )}
          {manager && row.status === "review" && (
            <button disabled={busy} className="button button-primary" onClick={() => act("approve")}>
              Approve recipient and statement
            </button>
          )}
          {["review", "queued", "pending"].includes(row.status) && (
            <>
              <p>
                Expires {new Date(row.expiresAt).toLocaleDateString()}. Withdraw before editing. Changes
                require new approvals.
              </p>
              <button
                className="min-h-11 justify-self-start cursor-pointer border-0 bg-transparent p-0 underline underline-offset-4"
                disabled={busy}
                onClick={() => act("revoke")}
              >
                Withdraw request
              </button>
            </>
          )}
          <details>
            <summary className="cursor-pointer">Request history</summary>
            {row.history.map((item, i) => (
              <p className="mt-2 text-sm" key={i}>
                {new Date(item.at).toLocaleString()} · {item.event}
              </p>
            ))}
          </details>
        </>
      )}
      {!manager && editable && !store.error && (
        <details>
          <summary className="cursor-pointer text-lagoon font-semibold">
            Request a supervisor’s confirmation
          </summary>
          <form
            className="em-grid gap-3 pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              void act("consent");
            }}
          >
            <label>
              Supervisor’s work email
              <input
                className="mt-2 block w-full min-w-0 rounded-lg border border-solid border-slate-300 bg-white p-3"
                required
                type="email"
                disabled={busy}
                value={recipient}
                onChange={(e) => {
                  setRecipient(e.target.value);
                  setAgree(false);
                }}
              />
            </label>
            <label>
              Exact statement to verify
              <textarea
                required
                rows={4}
                disabled={busy}
                minLength={10}
                maxLength={2000}
                value={claim}
                onChange={(e) => {
                  setClaim(e.target.value);
                  setAgree(false);
                }}
              />
            </label>
            {(!review || !!review.flags.length) && (
              <p role="alert">Remove sensitive details before sharing. {review?.flags.join(", ")}</p>
            )}
            <label className="flex items-start gap-3">
              <input
                className="size-5 shrink-0"
                type="checkbox"
                required
                checked={agree}
                disabled={busy}
                onChange={(e) => setAgree(e.target.checked)}
              />
              I authorize sharing this statement with this recipient after case manager approval, including
              email reminders.
            </label>
            <button
              className="button button-primary"
              disabled={!agree || busy || !review || !!review.flags.length}
            >
              Submit for manager approval
            </button>
          </form>
        </details>
      )}
      {busy && <span role="status">Saving…</span>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
