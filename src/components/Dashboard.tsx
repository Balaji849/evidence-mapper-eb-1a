import { useEffect, useState, type FormEvent } from "react";
import { getCriteriaData } from "@/lib/criteria";
import { awaitingReview, lowConfidence, missingProof, overdue, summarize } from "@/lib/dashboard";
import { requestEvidence } from "@/lib/evidence-api";
import { ProfileSchema, type ApplicantProfile, type CreateEntryRequest, type EvidenceEntryDTO as Entry, type PatchEntryRequest, type WorkspaceRole } from "@/lib/schemas";
import { AchievementForm } from "./AchievementForm";
import { Verification, useVerifications } from "./Verification";
import { EntryCard } from "./EntryCard";
import type { EntryLoadState } from "./EntryList";

const dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const timestamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

function Profile() {
  const [profile, setProfile] = useState<ApplicantProfile>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    requestEvidence("/api/profile", ProfileSchema, "Could not open your profile.", { signal: controller.signal, cache: "no-store" })
      .then(setProfile).catch(error => { if (!controller.signal.aborted) setMessage(error.message); });
    return () => controller.abort();
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      setProfile(await requestEvidence("/api/profile", ProfileSchema, "Could not save your profile.", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile),
      }));
      setMessage("Profile saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="desk-paper access-form" onSubmit={save}>
    <h2>Applicant profile</h2>
    <p>Both fields are optional. Your case manager can see them alongside your submissions.</p>
    {profile ? <>
      <label>Display name<input type="text" maxLength={80} value={profile.name} disabled={busy}
        onChange={e => { setMessage(""); setProfile({ ...profile, name: e.target.value }); }} /></label>
      <label>Field of work<input type="text" maxLength={100} value={profile.field} disabled={busy}
        onChange={e => { setMessage(""); setProfile({ ...profile, field: e.target.value }); }} /></label>
      <button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
    </> : !message && <p>Loading profile…</p>}
    <p role="status">{message}</p>
  </form>;
}

function Activity({ entry }: { entry: Entry }) {
  const events = [
    [entry.createdAt, "Achievement submitted"],
    [entry.alertStartedAt, "First review email attempt"],
    [entry.alertAcceptedAt, "Review email accepted by provider"],
    [entry.reminderSentAt, "Reminder accepted by provider"],
    [entry.reviewedAt, "Latest manager review saved"],
  ].filter((event): event is [string, string] => Boolean(event[0])).sort(([a], [b]) => a.localeCompare(b));
  return <details className="desk-events">
    <summary>Review and email activity</summary>
    <ol>{events.map(([date, label]) => <li key={label}>{label}<time dateTime={date}>{timestamp.format(new Date(date))}</time></li>)}</ol>
    {entry.managerAlert && <p>Review email status · {entry.managerAlert}</p>}
  </details>;
}

type DashboardProps = {
  role: WorkspaceRole;
  entries: Entry[];
  state: EntryLoadState;
  retry: () => void;
  add: (input: CreateEntryRequest) => Promise<void>;
  patch: (id: string, patch: PatchEntryRequest) => Promise<void>;
};

export function Dashboard({ role, entries, state, retry, add, patch }: DashboardProps) {
  const verifications = useVerifications(entries);
  const manager = role === "manager";
  const [screen, setScreen] = useState<"entries" | "profile" | "add" | "criteria" | "applicants">("entries");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All entries");
  const [chosen, setChosen] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const stats = summarize(entries, now);
  const filters: Record<string, (entry: Entry) => boolean> = {
    "All entries": () => true,
    "Employer requests": e => !!verifications.rows[e.id],
    "Awaiting approval": e => verifications.rows[e.id]?.status === "review",
    "Pending review": awaitingReview,
    "Low confidence": lowConfidence,
    "Overdue": e => overdue(e, now),
    "Missing proof": e => missingProof(e) > 0,
    "With feedback": e => Boolean(e.managerNote),
    "Reviewed": e => !awaitingReview(e),
    "Ready for review": e => e.status === "Ready for review",
    "Rejected": e => e.status === "Rejected",
    "Email issues": e => e.managerAlert === "failed" || e.managerAlert === "unconfigured",
  };
  const criteria = getCriteriaData().criteria;
  const visible = entries.filter(e => {
    const matches = filters[filter]?.(e) ?? e.criterionTitle === filter;
    return matches && [e.id, e.applicantRef, e.profile?.name, e.profile?.field, e.criterionTitle, e.achievementText, e.managerNote]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  const selected = visible.find(e => e.id === chosen) ?? visible[0];
  function show(label: string) {
    setScreen("entries");
    setQuery("");
    setChosen("");
    setFilter(label);
  }
  const metrics: [string, number][] = manager
    ? [["Applicants", stats.applicants], ["Pending review", stats.pending], ["Low confidence", stats.low], ["Overdue", stats.overdue]]
    : [["All entries", entries.length], ["Criteria mapped", stats.criteria.size], ["Missing proof", stats.missing], ["With feedback", stats.feedback]];
  if (state.status !== "ready") return <div className="desk-paper desk-loading" role="status">
    {state.status === "error" ? <><p>{state.message}</p><button className="button button-secondary" onClick={retry}>Try again</button></> : "Loading entries…"}
  </div>;

  return <div className="desk-body">
    <div className="desk-heading">
      <div><p className="desk-label">EB-1A / {manager ? "Case manager" : "Applicant"}</p>
        <h1>{manager ? "Case reviews" : "My evidence"}</h1>
      </div>
      <div className="desk-actions">
        {screen !== "entries" ? <button className="button button-secondary" onClick={() => show("All entries")}>← Back to entries</button>
          : manager ? <button className="button button-secondary" onClick={retry}>Refresh queue</button>
          : <>
            <button className="button button-secondary" onClick={() => setScreen("profile")}>My profile</button>
            <button className="button button-primary" onClick={() => setScreen("add")}>+ Add achievement</button>
          </>}
      </div>
    </div>
    {screen === "profile" ? <Profile /> : screen === "add" ?
      <AchievementForm checkingSession={false} onComplete={async input => { await add(input); show("All entries"); }} /> : <>
      <div className="mb-[26px] em-grid grid-cols-2 gap-px overflow-clip rounded-[18px] bg-[#366069] min-[821px]:grid-cols-4">
        {metrics.map(([label, count]) => <button key={label} className="desk-metric"
          aria-pressed={label === "Criteria mapped" ? screen === "criteria" : label === "Applicants" ? screen === "applicants" : screen === "entries" && label === filter}
          onClick={() => label === "Criteria mapped" ? setScreen("criteria") : label === "Applicants" ? setScreen("applicants") : show(label)}>
          <span>{label}</span>
          <strong>{count}{label === "Criteria mapped" && <small> / 10</small>}</strong>
          {label === "Criteria mapped" && <span className="desk-scale" aria-hidden="true">
            {criteria.map(c => <i key={c.id} data-covered={stats.criteria.has(c.id)} />)}
          </span>}
          {label === "Overdue" && <small>Waiting 24 hours or more</small>}
        </button>)}
      </div>
      {screen === "applicants" ? <div className="desk-paper">
        <h2>Applicants with submissions</h2>
        {!entries.length && <p>No submissions yet.</p>}
        {Array.from(new Set(entries.map(entry => entry.applicantRef))).map(ref => {
          const cases = entries.filter(entry => entry.applicantRef === ref);
          const profile = cases[0].profile;
          return <button className="desk-criterion" key={ref} onClick={() => { show("All entries"); setQuery(ref ?? ""); }}>
            <span>{ref?.slice(-6)}</span>
            <div>{profile?.name || "Applicant"}{profile?.field && <p>{profile.field}</p>}</div>
            <strong>{cases.length} {cases.length === 1 ? "entry" : "entries"} →</strong>
          </button>;
        })}
      </div> : screen === "criteria" ? <div className="desk-paper">
        <h2>EB-1A criteria</h2>
        <p>Mapped criteria reflect suggested matches. They do not establish eligibility.</p>
        {criteria.map(c => {
          const count = entries.filter(e => e.criterionId === c.id).length;
          return <button className="desk-criterion" key={c.id} disabled={!count} onClick={() => show(c.title)}>
            <span>{String(c.id).padStart(2, "0")}</span>{c.title}<strong>{count ? count + (count === 1 ? " entry →" : " entries →") : "No match"}</strong>
          </button>;
        })}
      </div> : <div className="em-grid grid-cols-1 items-start gap-[22px] min-[821px]:grid-cols-[minmax(300px,.78fr)_minmax(0,1.38fr)] min-[821px]:gap-6">
        <section className="desk-paper desk-index" aria-label={manager ? "Review queue" : "My achievements"}>
          <h2>{manager ? "Review queue" : "Achievements"} <small>{visible.length}</small></h2>
          <input type="text" aria-label="Search entries" placeholder={manager ? "Applicant, reference or text" : "Search achievements"} value={query} onChange={e => setQuery(e.target.value)} />
          <select aria-label="Filter entries" value={filter} onChange={e => { setFilter(e.target.value); setChosen(""); }}>
            {Object.keys(filters).filter(key => manager || !["Overdue", "Email issues"].includes(key)).map(key => <option key={key}>{key}</option>)}
            {criteria.filter(c => stats.criteria.has(c.id)).map(c => <option key={c.id}>{c.title}</option>)}
          </select>
          <div className="desk-list em-grid max-h-[330px] overflow-y-auto [scrollbar-width:thin] min-[821px]:max-h-[64svh]">
            {visible.map(e => <button key={e.id} aria-pressed={e.id === selected?.id} aria-controls="desk-detail"
              onClick={() => {
                setChosen(e.id);
                if (window.matchMedia("(max-width: 820px)").matches) document.getElementById("desk-detail")?.focus();
              }}>
              <span>{manager ? e.profile?.name || "Applicant " + (e.applicantRef?.slice(-6) ?? "—") : dates.format(new Date(e.createdAt))}
                <small>#{e.id.slice(-8)}</small></span>
              <strong>{e.criterionTitle ?? "No matching criterion"}</strong>
              {verifications.rows[e.id] && <span className="text-lagoon font-semibold">Employer · {verifications.rows[e.id].status === "review" ? "Awaiting manager approval" : verifications.rows[e.id].status}</span>}
              <span className="desk-excerpt">{e.achievementText}</span>
              <span className="desk-state">{manager ? overdue(e, now) ? "Overdue" : awaitingReview(e) ? "Pending review" : "Reviewed" : e.status}
                {manager && lowConfidence(e) && <em>Low confidence</em>}
              </span>
            </button>)}
          </div>
          {!visible.length && <p>{entries.length ? "No matching entries." : "No submissions yet."}</p>}
        </section>
        <section id="desk-detail" className="desk-paper desk-detail" tabIndex={-1} aria-label="Selected evidence">
          {selected ? <>
            <div className="desk-ref">{selected.demoEntry && "Test entry · "}#{selected.id.slice(-8)} · {dates.format(new Date(selected.createdAt))}</div>
            {manager && <p className="desk-person">{[selected.profile?.name || "Applicant", selected.applicantRef?.slice(-6), selected.profile?.field].filter(Boolean).join(" · ")}</p>}
            {manager && <Activity entry={selected} />}
            <Verification key={"verify"+selected.id} entry={selected} manager={manager} store={verifications} />
            <EntryCard key={selected.id} entry={selected} manager={manager} onPatch={patch} />
          </> : <div className="em-grid min-h-[200px] content-center justify-items-start gap-4">
            <h2>{entries.length ? "No results" : manager ? "Your queue is empty" : "Add your first achievement"}</h2>
            {entries.length ? <button className="button button-secondary" onClick={() => show("All entries")}>Clear filters</button>
              : manager ? <p>Assigned submissions will appear here.</p> : <p>Use Add achievement to get a suggested criterion and a list of supporting documents.</p>}
          </div>}
        </section>
      </div>}
    </>}
  </div>;
}
