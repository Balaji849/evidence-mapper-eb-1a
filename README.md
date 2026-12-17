# Evidence Mapper

Evidence Mapper helps EB-1A petitioners organize achievements and supporting evidence for case manager review. A client submits an achievement, Gemini suggests a possible match against the ten criteria summaries, and the workspace turns the missing evidence into a checklist.

## What you can do

- **Client:** Submit an achievement, review the suggested criterion and reasoning, and record each proof file’s name, type, and date. The document itself stays on your device.
- **Case manager:** Open the same entries in a review queue, save a note, and set an entry’s status to **Needs proof**, **Ready for review**, or **Rejected**.
- **Both roles:** Sign in with separate access codes for the same case. Evidence entries, file details, and reviews persist in MongoDB across refreshes.

Evidence Mapper is a personal portfolio project. Its suggestions are for expert review. It does not provide legal advice.

## QA evidence

- [QA readiness audit](docs/qa-readiness.md) covers the latest live workflow, regression tests, confirmed defects, and release blockers.
- [Original mobile QA report (PDF)](output/pdf/evidence-mapper-qa-report.pdf) covers the 320px overflow fix and the original retest.

At a 320px viewport, the proof row originally widened the document to 361px and clipped file details. The fix kept the document at 320px. Two Playwright regression tests verified that long filenames and MIME types fit in both views.

| Before the fix | After the fix |
| --- | --- |
| <img src="output/pdf/evidence-mobile-before.png" alt="At 320px, the filename and MIME type extend past the proof row and are clipped" width="250"> | <img src="output/pdf/evidence-mobile-after.png" alt="At 320px, the filename, MIME type, date, and upload control fit inside the proof row" width="250"> |

The original report also records a separate live run with Gemini and isolated MongoDB on a local HTTPS production build. The before-and-after screenshots use the same fictional fixture so the layout comparison is repeatable.

## Run locally

Use Node.js 22.9 or newer, a running MongoDB instance, and a Gemini API key.

1. Run `npm ci`.
2. Copy [`.env.example`](.env.example) to `.env.local`. For local MongoDB, set `MONGODB_URI=mongodb://127.0.0.1:27017/evidence_mapper`. Add your own `GEMINI_API_KEY` and keep the example `GEMINI_MODEL`.
3. Run `npm run access -- create`. The command prints separate client and case manager codes for one workspace. Keep the codes private.
4. Set `PUBLIC_REVIEW_WORKSPACE_ID` to the workspace UUID from step 3. Use the same UUID in the email mapping below. Keep access codes private.
5. Run `npm run dev` and open [Start check](http://127.0.0.1:3000/#workspace). Describe an achievement, consent and select **Analyze achievement**. Save the private return code before leaving.

### Private dashboards

- [Applicant dashboard](http://127.0.0.1:3000/dashboard) accepts the private return code. Applicants can add achievements, record file details, review feedback and optionally share a display name and field of work with the assigned manager. Criteria mapped counts distinct suggested matches across saved achievements.
- [Manager dashboard](http://127.0.0.1:3000/manager) accepts a manager code. Each workspace with submissions counts as one applicant. Search by name, reference or achievement and select an entry to save a review. Saving a review clears the pending flag even if the status remains **Needs proof**. Entries awaiting a first review for at least 24 hours appear under **Overdue**.
- Sign out before switching roles in one browser. The activity panel shows available timestamps and the most recent review. Provider acceptance does not confirm inbox delivery.

### Public submissions

Visitors can type immediately. The first valid submission creates a separate client workspace and a 12-hour session. Only the new client and assigned manager can access that client's entries. The original client in the manager's workspace cannot see other clients' submissions. The return code is shown once and stored as a hash on the server.

Public intake requires an active manager grant in the configured workspace. Without it, existing users can still sign in. The server allows 12 new public workspaces and 12 public analyses per 10-minute window across all visitors. Review those shared limits and add per-visitor abuse protection before a high-traffic launch.

### Manager email alerts

New entries use Gemini's estimate of how well the description fits one of the ten local summaries. This score is uncalibrated and says nothing about approval odds. Unmatched entries score zero. When Gemini lists no evidence, the checklist uses the criterion's typical proof or asks for a dated record of the client's contribution.

Scores strictly below 0.70 trigger a review email after saving. Existing entries keep their original labels. The email contains a short reference visible in the manager queue and a workspace link when an HTTPS origin is configured. Managers still need their access code.

1. Set `RESEND_API_KEY` and `ALERT_FROM_EMAIL` (a plain address on a verified sending domain) in the server environment.
2. Set `MANAGER_EMAILS_JSON` to a JSON object mapping each workspace UUID to its authorized manager's email address. See [.env.example](.env.example). Update this mapping when manager access changes. Missing mappings leave alerts pending.
3. Restart the server. Schedule `npm run alerts` every five minutes with the same environment for retries. Each run processes up to 100 due alerts, including previously unconfigured ones. Monitor nonzero exit codes and check failed entries in the manager queue.

The app attempts delivery immediately. Provider acceptance does not confirm inbox delivery. Retries reuse the entry ID and stop after 23 hours from the first configured attempt, within [Resend's 24-hour deduplication window](https://resend.com/docs/dashboard/emails/idempotency-keys). Check the provider log before manually following up on an uncertain result.

## Implementation and tests

| Area | Implementation |
| --- | --- |
| Interface | Next.js App Router, React, and TypeScript |
| Analysis | The server sends the description to Gemini after consent and validates the structured response with Zod |
| Persistence | Mongoose stores case-scoped entries, proof metadata, and reviews. A repeated submission can return the existing entry |
| Access | Workspace-scoped access codes and database-backed sessions. The server checks the role and case on each protected request |

```sh
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

The [mobile regression tests](tests/evidence-mobile.spec.ts) use browser fixtures and can run without Gemini or MongoDB credentials. The QA report records the live integration check separately.

## Deployment notes

Set `APP_ORIGIN` to the exact public HTTPS origin without a trailing slash. Use a private MongoDB instance and host-managed credentials. Before accepting real submissions, review the workspace’s privacy and retention policies and use a Gemini project with active Cloud Billing. [Gemini data-use terms](https://aistudio.google.com/docs/terms#data-use-paid)

Use `npm run access -- create` to provision a case, `npm run access -- issue <workspace-id> <role>` to issue a new code, and `npm run access -- revoke <grant-id>` to revoke a code and its sessions.

The [original engineering plan](PHASES.md) records the project’s initial milestones. The UI kit and bundled font carry their licenses in [public/assets](public/assets/LICENSE) and [src/app/fonts](src/app/fonts/OFL.txt).
