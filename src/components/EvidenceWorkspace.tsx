"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { requestEvidence } from "@/lib/evidence-api";
import { EvidenceEntrySchema, type CreateEntryRequest, type EvidenceEntryDTO, type PatchEntryRequest, type WorkspaceRole } from "@/lib/schemas";
import { AchievementForm } from "./AchievementForm";
import Link from "next/link";
import { Dashboard } from "./Dashboard";
import { EntryCard } from "./EntryCard";
import { EntryList, ReviewQueue, type EntryLoadState } from "./EntryList";

const entriesSchema = z.array(EvidenceEntrySchema);

function mergeEntries(current: EvidenceEntryDTO[], received: EvidenceEntryDTO[]) {
  if (!current.length) return received;

  const entriesById = new Map(received.map((entry) => [entry.id, entry]));
  for (const entry of current) {
    const saved = entriesById.get(entry.id);
    if (!saved || entry.updatedAt > saved.updatedAt) entriesById.set(entry.id, entry);
  }

  return [...entriesById.values()].sort((first, second) => (
    second.createdAt.localeCompare(first.createdAt) || second.id.localeCompare(first.id)
  ));
}

export function EvidenceWorkspace({ accessRole, onSignOut, onStart, signInPanel, checkingSession, dashboard }: {
  dashboard?: boolean;
  checkingSession: boolean;
  accessRole: WorkspaceRole | null;
  onStart: () => Promise<void>;
  signInPanel: React.ReactNode;
  onSignOut: () => void;
}) {
  const pendingPatches = useRef(new Map<string, Promise<void>>());
  const [entries, setEntries] = useState<EvidenceEntryDTO[]>([]);
  const [loadState, setLoadState] = useState<EntryLoadState>({ status: "loading" });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<string>();
  const selectedEntry = entries.find((entry) => entry.id === selectedId) ?? entries[0];

  useEffect(() => {
    if (!accessRole) return;
    const controller = new AbortController();
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const savedEntries = await requestEvidence("/api/entries", entriesSchema, "Could not load evidence entries. Try again.", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setEntries((current) => dashboard ? savedEntries : mergeEntries(current, savedEntries));
        setLoadState({ status: "ready" });
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadState({ status: "error", message: error instanceof Error ? error.message : "Could not load evidence entries. Try again." });
      }
    });

    return () => controller.abort();
  }, [loadAttempt, accessRole, dashboard]);

  const retryLoad = useCallback(() => {
    setLoadState({ status: "loading" });
    setLoadAttempt((current) => current + 1);
  }, []);

  async function addEntry(input: CreateEntryRequest) {
    if (!accessRole) await onStart();
    const entry = await requestEvidence("/api/entries", EvidenceEntrySchema, "Could not save the evidence entry. Try again.", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    setEntries((current) => mergeEntries(current, [entry]));
    setSelectedId(entry.id);
    if (loadState.status === "error") retryLoad();
  }

  const updateEntry = useCallback(async (entryId: string, patch: PatchEntryRequest) => {
    const previous = pendingPatches.current.get(entryId);
    // Apply responses in order if both views update the same entry.
    const operation = (async () => {
      await previous?.catch(() => undefined);
      const saved = await requestEvidence(`/api/entries/${entryId}`, EvidenceEntrySchema, "Could not save the evidence update. Try again.", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      setEntries((current) => current.map((entry) => entry.id === entryId ? { ...saved, profile: entry.profile } : entry));
    })();

    pendingPatches.current.set(entryId, operation);
    try {
      await operation;
    } finally {
      if (pendingPatches.current.get(entryId) === operation) pendingPatches.current.delete(entryId);
    }
  }, []);

  if (dashboard && accessRole) {
    return <Dashboard role={accessRole} entries={entries} state={loadState} retry={retryLoad}
      add={addEntry} patch={updateEntry} />;
  }

  return (
    <>
      {accessRole && <div className="role-bar">
        <div className="flex flex-wrap items-center justify-between gap-[var(--s-3)] py-3">
          <strong>{accessRole === "manager" ? "Case manager" : "Client"}</strong>
          <Link className="result-link" href={accessRole === "manager" ? "/manager" : "/dashboard"}>Open dashboard →</Link>
          <button type="button" className="button button-secondary" onClick={onSignOut}>Sign out</button>
        </div>
      </div>}
      <div className="workspace-content">
        {accessRole !== "manager" ? (
          <div id="client-panel">
            <div className="client-grid em-grid grid-cols-1 items-start gap-[var(--s-6)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-stretch">
              <AchievementForm onComplete={addEntry} checkingSession={checkingSession} />
              {accessRole ? (
                <div className="entries-slot">
                  <EntryList entries={entries} onPatch={updateEntry} loadState={loadState} onRetry={retryLoad} />
                </div>
              ) : (
                <aside className="panel intake-guide">
                  <div className="panel-heading">
                    <h3>What to include</h3>
                    <p>Start with one achievement. A few sentences are enough.</p>
                  </div>
                  <blockquote>“In 2025, I reviewed four papers for a robotics conference. The program chair confirmed my reviews by email.”</blockquote>
                  <p>We’ll suggest a criterion, explain the match and list the documents you could use as proof.</p>
                  <p>You’ll get a private code to come back to your results.</p>
                  {signInPanel}
                </aside>
              )}
            </div>
          </div>
        ) : (
          <div id="manager-panel">
            <div className={`em-grid grid-cols-1 items-start gap-[var(--s-6)] lg:items-stretch ${selectedEntry ? "lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]" : ""}`}>
              <ReviewQueue
                entries={entries}
                loadState={loadState}
                onRetry={retryLoad}
                selectedId={selectedEntry?.id}
                onSelect={setSelectedId}
              />
              {selectedEntry && (
                <section className="panel review-panel" id="selected-entry" aria-labelledby="selected-entry-heading">
                  <h3 id="selected-entry-heading" className="sr-only">Selected evidence entry</h3>
                  <EntryCard key={selectedEntry.id} entry={selectedEntry} manager onPatch={updateEntry} />
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
