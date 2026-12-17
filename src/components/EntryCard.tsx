import { memo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ENTRY_STATUSES,
  PatchEntryRequestSchema,
  type EntryStatus,
  type EvidenceEntryDTO,
  type PatchEntryRequest,
  type ProofItem,
} from "@/lib/schemas";

const statusClass: Record<EntryStatus, string> = {
  "Needs proof": "status-needs-proof",
  "Ready for review": "status-ready",
  Rejected: "status-rejected",
};

const fileDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

type SavePatch = (patch: PatchEntryRequest) => Promise<void>;

export function StatusBadge({ status }: { status: EntryStatus }) {
  return <span className={`status-badge ${statusClass[status]}`}>{status}</span>;
}

function ProofRow({ item, onPatch }: { item: ProofItem; onPatch?: SavePatch }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !onPatch || saving) return;

    const patch = PatchEntryRequestSchema.safeParse({
      action: "attach_file",
      proofItemId: item.id,
      fileName: file.name,
      fileType: file.type || "Unknown type",
    });
    if (!patch.success) {
      setError("Could not add these file details. Use a file name of 255 characters or fewer.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      await onPatch(patch.data);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save file details. Choose the file again to retry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="proof-row">
      <span className="proof-mark" data-attached={item.files.length > 0} aria-hidden="true" />
      <div className="proof-content">
        <p>{item.label}</p>
        {item.files.length > 0 && (
          <ul className="proof-files" aria-label="File details">
            {item.files.map((file, index) => (
              <li key={index}>
                <strong>{file.fileName}</strong>
                <span>{file.fileType} · <time dateTime={file.uploadedAt}>{fileDate.format(new Date(file.uploadedAt))}</time></span>
              </li>
            ))}
          </ul>
        )}
        {onPatch && (
          <label className="button button-secondary file-control">
            <input className="sr-only" type="file" aria-label={`Add file details for ${item.label}`} disabled={saving} onChange={selectFile} />
            {saving ? "Saving file details…" : <><span aria-hidden="true">+</span> Add file details</>}
          </label>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </li>
  );
}

function ReviewForm({ entry, onPatch }: { entry: EvidenceEntryDTO; onPatch: SavePatch }) {
  const [status, setStatus] = useState(entry.status);
  const [note, setNote] = useState(entry.managerNote);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const formId = `review-${entry.id}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setError("");
    setSaved(false);
    setSaving(true);
    try {
      await onPatch({ action: "update_review", status, managerNote: note.trim() });
      setNote(note.trim());
      setSaved(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the review. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="review-form" onSubmit={submit} aria-labelledby={`${formId}-heading`}>
      <h4 id={`${formId}-heading`}>Case manager review</h4>
      <label className="field-label" htmlFor={`${formId}-status`}>Review status</label>
      <select
        id={`${formId}-status`}
        value={status}
        disabled={saving}
        onChange={(event) => {
          setStatus(event.target.value as EntryStatus);
          setSaved(false);
        }}
      >
        {ENTRY_STATUSES.map((option) => <option key={option}>{option}</option>)}
      </select>
      <label className="field-label" htmlFor={`${formId}-note`}>Manager note</label>
      <textarea
        id={`${formId}-note`}
        rows={3}
        maxLength={2000}
        value={note}
        readOnly={saving}
        onChange={(event) => {
          setNote(event.target.value);
          setSaved(false);
        }}
      />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="review-actions">
        <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving review…" : "Save review"}</button>
        <span role="status">{saved && "Review saved."}</span>
      </div>
    </form>
  );
}

export const EntryCard = memo(function EntryCard({
  entry,
  manager = false,
  onPatch,
}: {
  entry: EvidenceEntryDTO;
  manager?: boolean;
  onPatch: (entryId: string, patch: PatchEntryRequest) => Promise<void>;
}) {
  const headingId = `${manager ? "manager" : "client"}-entry-${entry.id}`;

  function patchEntry(patch: PatchEntryRequest) {
    return onPatch(entry.id, patch);
  }

  return (
    <article className="entry-card" aria-labelledby={headingId}>
      <div className="entry-meta">
        <span>{entry.criterionId === null ? "Unmatched" : `Criterion ${entry.criterionId}`}</span>
        <StatusBadge status={entry.status} />
      </div>
      <h3 id={headingId}>{entry.criterionTitle ?? "No matching EB-1A criterion"}</h3>
      <span className="confidence-label">{entry.confidenceScore ?? entry.confidence} match confidence</span>
      {entry.managerAlert && (
        <p className="criterion-note" role="status">
          {manager && <>Entry {entry.id.slice(-8)} · </>}
          {({
            accepted: "Manager review email accepted for delivery.",
            queued: "Manager review email queued.",
            failed: "Manager email unconfirmed. The entry is in the review queue.",
            unconfigured: "Manager email is not configured. The entry is in the review queue.",
          })[entry.managerAlert]}
        </p>
      )}

      <div className="entry-section">
        <h4>Achievement</h4>
        <p className="entry-achievement">{entry.achievementText}</p>
      </div>
      <div className="entry-section">
        {entry.contribution && <div className="mb-4 em-grid gap-2 wrap-anywhere">
          <h4>Suggested contribution statement</h4>
          <p>{entry.contribution}</p>
          <small>Check the facts before requesting verification.</small>
        </div>}
        <h4>Analysis</h4>
        <p>{entry.reason}</p>
        {entry.criterionId !== null && (
          <p className="criterion-note">Check this suggested match against the official USCIS criteria.</p>
        )}
      </div>
      <div className="entry-section">
        <h4>Proof checklist</h4>
        {entry.proofItems.length > 0 ? (
          <>
            {!manager && <p className="criterion-note">Rename sensitive files before adding them. The checklist stores file names, types, and dates.</p>}
            <ul className="mt-1 em-grid list-none gap-2 p-0">
              {entry.proofItems.map((item) => (
                <ProofRow key={item.id} item={item} onPatch={manager ? undefined : patchEntry} />
              ))}
            </ul>
          </>
        ) : <p>The analysis listed no specific evidence to collect.</p>}
      </div>

      {manager ? <ReviewForm entry={entry} onPatch={patchEntry} /> : entry.managerNote && (
        <div className="entry-section">
          <h4>Manager note</h4>
          <p className="entry-achievement">{entry.managerNote}</p>
        </div>
      )}
    </article>
  );
});
