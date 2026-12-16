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
4. Run `npm run dev` and open [the local app](http://127.0.0.1:3000). Try **Research article** in the client form, then sign in with the case manager code to review the saved entry.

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
