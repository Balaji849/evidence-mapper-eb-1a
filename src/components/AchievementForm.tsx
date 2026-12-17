import { useRef, useState, type FormEvent } from "react";
import { screenDraft } from "@/lib/screening";
import {
  ACHIEVEMENT_MAX_LENGTH,
  ACHIEVEMENT_MIN_LENGTH,
  AnalyzeRequestSchema,
  type CreateEntryRequest,
} from "@/lib/schemas";

export function AchievementForm({
  onComplete,
  checkingSession,
}: {
  checkingSession: boolean;
  onComplete: (entry: CreateEntryRequest) => Promise<void>;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [requestError, setRequestError] = useState("");
  const [pending, setPending] = useState(false);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const consentField = useRef<HTMLInputElement>(null);
  const requestId = useRef<string>(undefined);
  const [completed, setCompleted] = useState(false);
  const count = text.trim().length;
  const review = screenDraft(text);
  const pendingLabel = "Analyzing and saving…";

  function updateText(value: string) {
    setConsent(false);
    setConsentError(false);
    setText(value);
    setFieldError("");
    setRequestError("");
    setCompleted(false);
    requestId.current = undefined;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || checkingSession || !review || review.flags.length) return;

    setRequestError("");
    setCompleted(false);
    const input = AnalyzeRequestSchema.safeParse({ achievementText: text });
    if (!input.success) {
      setFieldError(input.error.issues[0].message);
      field.current?.focus();
      return;
    }

    setFieldError("");
    if (!consent) {
      setConsentError(true);
      consentField.current?.focus();
      return;
    }

    setPending(true);
    try {
      requestId.current ??= Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      await onComplete({ ...input.data, consent: true, requestId: requestId.current });
      setText("");
      setConsent(false);
      requestId.current = undefined;
      setCompleted(true);
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : "Could not complete the submission. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel achievement-panel" aria-labelledby="achievement-heading">
      <div className="panel-heading">
        <h3 id="achievement-heading">Describe an achievement</h3>
        <p>Describe your role, what changed and how you know. Leave out restricted details.</p>
      </div>

      <form noValidate onSubmit={submit}>
        <label className="field-label" htmlFor="achievement">
          Achievement description
        </label>
        <textarea
          ref={field}
          id="achievement"
          autoComplete="off"
          spellCheck={false}
          rows={5}
          placeholder="What did you do, and what came of it?"
          required
          aria-invalid={Boolean(fieldError) || count > ACHIEVEMENT_MAX_LENGTH}
          aria-describedby={fieldError ? "achievement-limits achievement-error" : "achievement-limits"}
          value={text}
          readOnly={pending}
          onChange={(event) => updateText(event.target.value)}
        />
        <div
          className="mt-2 flex flex-wrap justify-between gap-[var(--s-3)] font-[family-name:var(--font-mono)] text-xs text-[var(--p-muted)]"
          id="achievement-limits"
        >
          <span>
            {ACHIEVEMENT_MIN_LENGTH}–{ACHIEVEMENT_MAX_LENGTH.toLocaleString("en-US")} characters
          </span>
          <span className={count > ACHIEVEMENT_MAX_LENGTH ? "text-error" : undefined}>
            {count.toLocaleString("en-US")} / {ACHIEVEMENT_MAX_LENGTH.toLocaleString("en-US")}
          </span>
        </div>
        {fieldError && (
          <p className="form-error" id="achievement-error" role="alert">
            {fieldError}
          </p>
        )}
        <section
          aria-label="Confidential Achievement Translator"
          className="my-5 em-grid grid-cols-1 gap-2 rounded-xl border-0 border-l-4 border-solid border-lagoon bg-mist p-4 text-sm text-ink"
        >
          <h4 className="font-semibold text-base">Confidential Achievement Translator</h4>
          <p className="text-sm leading-6">
            Draft stays in this tab until submission. Local checks can miss names and sensitive details. Only
            share what you have permission to disclose.
          </p>
          {!review ? (
            <p role="alert">Screening failed. Edit your draft to retry.</p>
          ) : review.flags.length ? (
            <>
              <p role="status" className="font-semibold text-amber-900">
                Review before sharing · {review.flags.join(", ")}
              </p>
              <p className="whitespace-pre-wrap wrap-anywhere">{review.summary}</p>
              <button
                type="button"
                className="mt-1 min-h-11 cursor-pointer rounded-lg border-0 bg-lagoon px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-900"
                onClick={() => {
                  updateText(review.summary);
                  field.current?.focus();
                }}
              >
                Replace flagged details in draft
              </button>
            </>
          ) : (
            count > 0 && (
              <>
                <strong className="text-lagoon">What Gemini will receive if you agree</strong>
                <p className="whitespace-pre-wrap wrap-anywhere">{review.summary}</p>
              </>
            )
          )}
          {count > 0 && (
            <button
              type="button"
              disabled={pending}
              className="min-h-10 justify-self-start cursor-pointer border-0 bg-transparent p-0 text-sm text-lagoon underline underline-offset-4"
              onClick={() => updateText("")}
            >
              Clear draft
            </button>
          )}
        </section>
        <label className="consent-field">
          <input
            ref={consentField}
            type="checkbox"
            required
            checked={consent}
            disabled={pending || !review || !!review.flags.length}
            aria-invalid={consentError}
            aria-describedby={consentError ? "achievement-privacy consent-error" : "achievement-privacy"}
            onChange={(event) => {
              setConsent(event.target.checked);
              setConsentError(false);
            }}
          />
          <span>
            I agree to send this description to Google Gemini for analysis and save it in my workspace for
            case manager review.
          </span>
        </label>
        <p id="achievement-privacy" className="criterion-note privacy-note">
          Leave out passport numbers and any personal details the analysis does not need. Below 0.70 match
          confidence, the app requests manager review by email without including your description.
        </p>
        {consentError && (
          <p className="form-error" id="consent-error" role="alert">
            Confirm how the description will be used before submitting.
          </p>
        )}
        {requestError && (
          <p className="form-error" role="alert">
            {requestError}
          </p>
        )}

        <div className="analysis-actions">
          <button
            type="submit"
            className="button button-primary analyze-button"
            disabled={pending || checkingSession || !review || !!review.flags.length}
          >
            {pending ? pendingLabel : "Analyze achievement"}
            {!pending && (
              <span className="button-arrow" aria-hidden="true">
                →
              </span>
            )}
          </button>
          {completed && (
            <a className="result-link" href="#evidence-heading">
              View evidence entries <span aria-hidden="true">↓</span>
            </a>
          )}
        </div>
      </form>
      <span className="sr-only" role="status">
        {pending && pendingLabel}
      </span>
    </section>
  );
}
