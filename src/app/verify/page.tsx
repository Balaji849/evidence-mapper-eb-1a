"use client";

import { useRef, useState } from "react";

export default function Verify() {
  const link = useRef("");
  const [step, setStep] = useState<"request" | "verify" | "respond" | "done">("request");
  const [session, setSession] = useState("");
  const [claim, setClaim] = useState("");
  const [code, setCode] = useState("");
  const [decision, setDecision] = useState("");
  const [correction, setCorrection] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(action: string) {
    if (busy) return;
    link.current ||= window.location.hash.slice(1);
    if (!link.current) return setError("Open the original link in your invitation.");
    window.history.replaceState(null, "", "/verify");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/employer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          link: link.current,
          ...(action === "verify" ? { code } : action === "respond" ? { session, decision, correction } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setCode("");
      if (action === "request") setStep("verify");
      if (action === "verify") {
        setSession(data.session);
        setClaim(data.claim);
        setStep("respond");
      }
      if (action === "respond") {
        setSession("");
        setClaim("");
        setCorrection("");
        setStep("done");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to connect.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-12 text-ink sm:py-24">
      <div className="mx-auto max-w-xl">
        <p className="mb-5 font-semibold text-lagoon">Evidence Mapper</p>
        <section className="rounded-2xl border border-solid border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-lagoon">
            Employer verification
          </p>
          <h1 className="mb-5 text-3xl font-semibold tracking-tight">
            {
              {
                request: "Verify your work email",
                verify: "Enter your code",
                respond: "Review the statement",
                done: "Response recorded",
              }[step]
            }
          </h1>
          {step === "done" ? (
            <p role="status">
              Thank you. The case manager can now review your response. You can close this tab.
            </p>
          ) : (
            <form
              className="em-grid gap-5 text-base leading-6"
              onSubmit={(e) => {
                e.preventDefault();
                void send(step);
              }}
            >
              {step === "request" && (
                <p>
                  To protect the applicant’s privacy, we’ll send a six-digit code to the address that received
                  this invitation. Only continue if you are the intended recipient.
                </p>
              )}
              {step === "verify" && (
                <>
                  <label>
                    Six-digit code · valid for 10 minutes
                    <input
                      className="mt-2 block w-full rounded-lg border border-solid border-slate-300 p-3 tracking-widest"
                      required
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="min-h-11 justify-self-start cursor-pointer border-0 bg-transparent p-0 text-lagoon underline underline-offset-4"
                    disabled={busy}
                    onClick={() => send("request")}
                  >
                    Send a new code
                  </button>
                </>
              )}
              {step === "respond" && (
                <>
                  <blockquote className="rounded-lg bg-mist p-4 whitespace-pre-wrap wrap-anywhere">
                    {claim}
                  </blockquote>
                  <p>
                    Respond only if authorized. Leave out confidential details. Your reply is visible to the
                    applicant and case manager.
                  </p>
                  {["confirmed", "corrected", "declined"].map((value, i) => (
                    <label className="flex items-center gap-3" key={value}>
                      <input
                        required
                        type="radio"
                        name="decision"
                        value={value}
                        onChange={() => setDecision(value)}
                      />
                      {["Confirm this statement", "Suggest a correction", "Decline to verify"][i]}
                    </label>
                  ))}
                  {decision === "corrected" && (
                    <label>
                      Correction
                      <textarea
                        required
                        className="block w-full rounded-lg border border-solid border-slate-300 p-3"
                        maxLength={1000}
                        value={correction}
                        onChange={(e) => setCorrection(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              {error && (
                <p className="text-red-800" role="alert">
                  {error}
                </p>
              )}
              <button
                className="cursor-pointer rounded-lg border-0 bg-lagoon px-5 py-3 font-semibold text-white hover:bg-teal-900 disabled:opacity-60"
                disabled={busy}
              >
                {busy
                  ? "Please wait…"
                  : {
                      request: "Email me a code",
                      verify: "View statement",
                      respond: "Submit final response",
                    }[step]}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
