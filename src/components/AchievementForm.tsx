import { useRef, useState, type FormEvent } from "react";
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
  const pendingLabel = "Analyzing and saving…";

  function updateText(value: string) {
    setText(value);
    setFieldError("");
    setRequestError("");
    setCompleted(false);
    requestId.current = undefined;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || checkingSession) return;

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
      requestId.current ??= Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      await onComplete({ ...input.data, consent: true, requestId: requestId.current });
      setText("");
      setConsent(false);
      requestId.current = undefined;
      setCompleted(true);
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : "Could not complete the submission. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="panel achievement-panel" aria-labelledby="achievement-heading">
      <div className="panel-heading">
        <h3 id="achievement-heading">Describe an achievement</h3>
        <p>Include what you did, who was involved, and the result.</p>
      </div>

      <form noValidate onSubmit={submit}>
        <label className="field-label" htmlFor="achievement">Achievement description</label>
        <textarea
          ref={field}
          id="achievement"
          name="achievementText"
          rows={5}
          placeholder="What did you do, and what came of it?"
          required
          aria-invalid={Boolean(fieldError) || count > ACHIEVEMENT_MAX_LENGTH}
          aria-describedby={fieldError ? "achievement-limits achievement-error" : "achievement-limits"}
          value={text}
          readOnly={pending}
          onChange={(event) => updateText(event.target.value)}
        />
        <div className="field-meta" id="achievement-limits">
          <span>{ACHIEVEMENT_MIN_LENGTH}–{ACHIEVEMENT_MAX_LENGTH.toLocaleString("en-US")} characters</span>
          <span className={count > ACHIEVEMENT_MAX_LENGTH ? "text-error" : undefined}>
            {count.toLocaleString("en-US")} / {ACHIEVEMENT_MAX_LENGTH.toLocaleString("en-US")}
          </span>
        </div>
        {fieldError && <p className="form-error" id="achievement-error" role="alert">{fieldError}</p>}
        <label className="consent-field">
          <input
            ref={consentField}
            type="checkbox"
            required
            checked={consent}
            disabled={pending}
            aria-invalid={consentError}
            aria-describedby={consentError ? "achievement-privacy consent-error" : "achievement-privacy"}
            onChange={(event) => {
              setConsent(event.target.checked);
              setConsentError(false);
            }}
          />
          <span>I agree to send this description to Google Gemini for analysis and save it in my workspace for case manager review.</span>
        </label>
        <p id="achievement-privacy" className="criterion-note privacy-note">Leave out passport numbers and any personal details the analysis does not need. Below 0.70 match confidence, the app requests manager review by email without including your description.</p>
        {consentError && <p className="form-error" id="consent-error" role="alert">Confirm how the description will be used before submitting.</p>}
        {requestError && <p className="form-error" role="alert">{requestError}</p>}

        <div className="analysis-actions">
          <button type="submit" className="button button-primary analyze-button" disabled={pending || checkingSession}>
            {pending ? pendingLabel : "Analyze achievement"}
            {!pending && <span className="button-arrow" aria-hidden="true">→</span>}
          </button>
          {completed && <a className="result-link" href="#evidence-heading">View evidence entries <span aria-hidden="true">↓</span></a>}
        </div>
      </form>
      <span className="sr-only" role="status">{pending && pendingLabel}</span>
    </section>
  );
}
