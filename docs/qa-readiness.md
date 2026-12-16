# Evidence Mapper QA readiness

**Portfolio demo · Ready with fictional data.** The local production build completed the live Gemini workflow. The entry, proof file details, and case manager review persisted after refreshing both views. One live attempt returned a temporary analysis error. Verify Gemini before a timed demo.

**Real-user deployment · Blocked.** Session expiry can cost a client their unsaved draft. Concurrent submission retries can spend analysis quota twice. Access codes have no automatic expiry. The audit also leaves public hosting and data handling controls unverified.

## Audit environment

| Item | Environment |
| --- | --- |
| Date and baseline | 11 December 2026 (IST), `main` at `2c622c3`. Application code stayed at that baseline. |
| Toolchain | Windows x64, Node.js 22.12.0, npm 9.9.4, Next.js 16.5.1, TypeScript 5.9.3, ESLint 10.16.0, Playwright 1.65.2 |
| Live browser run | Chrome 159.0.8154.58, production bundle on local HTTPS, Gemini `gemini-3.5-flash-lite` |
| Storage and data | A dedicated MongoDB 8.0.5 process with a temporary data directory and a fresh database. Independent browser contexts used fictional workspaces and inputs. The test run stopped its own processes and removed its temporary data. |
| Failure injection | A local HTTP stub replaced Gemini for upstream failure and concurrent request checks. The database outage check stopped and restarted only the temporary MongoDB process. |

## Commands and actual results

| Command | Starting coverage | Final result |
| --- | --- | --- |
| `npm.cmd run lint` | Passed, exit 0 | Passed, exit 0 |
| `npm.cmd run typecheck` | Passed, exit 0 | Passed, exit 0 |
| `npm.cmd test` | 4 passed, exit 0 | 17 passed, exit 0 |
| `npm.cmd run test:e2e` | Initially stopped before tests, exit 1. Port 3000 was occupied. The rerun with the existing local app passed 2/2, exit 0. | 4 passed, exit 0. All four Chromium tests use mocked API responses. |
| `npm.cmd run build` | Initially exit 1 because the Windows sandbox blocked a Turbopack junction. The same command passed with junction permissions available. | Passed, exit 0, with six static pages generated. |

The final Playwright run used the existing dev server with `$env:PLAYWRIGHT_BASE_URL='http://127.0.0.1:3000'` and ran `npm.cmd run test:e2e`. The original mobile-only rerun used `npm.cmd run test:e2e -- tests/evidence-mobile.spec.ts`. The live audit served the built bundle with `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3195` behind a temporary HTTPS proxy. The local stub checks used a second production server with the same build.

## Workflow and negative checks

| Check | Result | Evidence |
| --- | --- | --- |
| Client sign-in, consent, Gemini analysis and save | **Pass · live** | Client signed in with a secure, HttpOnly, SameSite=Strict cookie. A fictional publication returned HTTP 201, criterion 6 and two proof suggestions. MongoDB stored one entry and a consent timestamp. |
| Proof details, manager review and refresh | **Pass · live** | The client selected a fictional PDF and the manager saved a note and **Ready for review**. Both refreshed views showed the entry, filename, type, date, status and note. MongoDB held filename, MIME type and timestamp for the proof item, with no file contents. |
| 243-character filename at 320px | **Pass · live** | Both views measured 320px document width with zero horizontal text overflow. [Client screenshot](qa-evidence/live-client-proof-320.png) · [Case manager screenshot](qa-evidence/live-case-manager-proof-320.png) |
| Invalid, unknown and revoked access codes | **Pass · live** | Malformed and unissued codes returned 401. Removing a test grant blocked new sign-ins and the manager’s active session. Refresh returned the manager to sign-in. |
| Expired sessions | **Pass · live** for server enforcement | Moving a test session expiry into the past made protected reads and writes return 401. The session endpoint returned a null role. Client recovery failed separately. See QA-01. |
| Expiring access codes | **Blocked · feature gap** | Grants have no expiry. A test grant dated 2020 still returned HTTP 200 in 2026. See QA-03. |
| Other workspaces, wrong roles and cross-origin writes | **Pass · live** | The other workspace’s client and manager each got an empty list and a 404 when trying their role’s allowed update on the first workspace’s entry. A client review and a manager submission or attachment each returned 403. An untrusted origin returned 403. |
| Blank and 2,001-character text, missing consent | **Pass · live** | The browser showed validation and sent no submission request. Direct POSTs with blank or overlong text and absent or false consent returned 400. No entry or analysis quota was used. |
| Replays after a save | **Pass · live** | An identical replay returned 200 and the same entry ID, with one analysis reservation. Reusing that ID with changed text returned 409. Repeated attachment PATCHes left one stored metadata record. |
| Concurrent in-flight replays | **Fail · mocked Gemini, live MongoDB** | The two requests returned 201 and 200 with one entry ID. The provider stub received two calls and the workspace quota increased by two. See QA-02. |
| Gemini failure and retry | **Pass · mocked Gemini, live MongoDB** | A stubbed upstream 503 led to three bounded attempts and one app 503. The draft and consent stayed in the form. No entry was saved. Restoring the stub returned 201 with the original request ID. A failed submission consumed one workspace attempt. |
| MongoDB outage and recovery | **Pass · stopped and restarted isolated MongoDB** | While MongoDB was down, GET and POST returned 503, the form kept text and consent, and no provider call or new record occurred. After restart, the browser reused its request ID, saved successfully, and older records remained. This simulates an outage before analysis. |
| Live provider availability | **One blocked attempt, later pass · live** | One browser run received an app 503 from the analysis path. The next live run passed the complete workflow. The upstream cause of that 503 is unverified. Earlier browser harness runs also needed selector corrections for text repeated in the manager queue and detail view. |
| Release environment | **Untested** | Public HTTPS deployment, physical phones, Firefox and Safari, expected production load, outages during an in-flight database write, backup restore, and retention or deletion procedures. |

## Confirmed defects and control gaps

### QA-01 · High · A session can expire while a client is writing

- **Reproduce.** In a disposable environment, sign in as a client and fill a valid description with consent. Set the current session’s `expiresAt` in `workspace_sessions` to a past time. Leave the page open and select **Analyze achievement**. Refresh and sign in again.
- **Expected.** A 401 provides an in-place way to sign in again with the draft available for retry.
- **Actual and impact.** The server protected the workspace, but the page kept showing a signed-in form with “Sign in to save an entry.” The user could sign out or reload to recover. After re-authentication the form was empty, so the user had to re-enter the draft. [Error screenshot](qa-evidence/live-expired-session-draft.png)
- **Root cause.** [The API helper](../src/lib/evidence-api.ts#L19) turns the 401 into a plain error. [Workspace access](../src/components/WorkspaceAccess.tsx#L28) checks the session on mount and has no 401 handling from workspace requests. [The form](../src/components/AchievementForm.tsx#L14) keeps its draft in component state, which resets when the workspace unmounts.

### QA-02 · Medium · Concurrent replays use two analysis attempts

- **Reproduce.** Run the app against a slow local Gemini stub and a fresh MongoDB workspace. As the client, send two simultaneous authenticated POSTs to `/api/entries` with identical valid text, `consent: true` and the same unused `requestId`. Count stub requests, the workspace’s analysis counter and the matching evidence records.
- **Expected.** The same request creates one entry, calls the provider once and uses one quota slot.
- **Actual and impact.** The two responses shared an entry ID and MongoDB stored one record. The stub received two calls and the counter increased by two. A retry while the original request is still running can add provider cost and leave fewer requests for the workspace.
- **Root cause.** [The entry route](../src/app/api/entries/route.ts#L40) checks for an existing record before [reserving quota and calling Gemini](../src/app/api/entries/route.ts#L47). [The atomic upsert](../src/app/api/entries/route.ts#L67) deduplicates the record after analysis has already run.

### QA-03 · Medium · Access codes remain valid until revoked

- **Reproduce.** Issue a code for an isolated workspace, backdate its grant’s `createdAt` to 2020, then use the code from a fresh browser context.
- **Expected for deployment.** Once a defined code lifetime elapses, the server rejects the old code and an operator can issue a fresh one.
- **Actual and impact.** The backdated grant still created a new session. The 12-hour lifetime applies to the session. A shared code retains the ability to start new sessions until someone revokes it.
- **Root cause.** [Grant provisioning](../scripts/access.ts#L18) stores a creation time without an expiry. [Sign-in](../src/lib/access.ts#L66) looks up the grant by code hash and applies an expiry only to the new session.

## Regression coverage added

- [Route tests](../src/lib/evidence-routes.test.ts) add nine cases for access, roles, scope, input validation, file limits and database errors. They use real route handlers with a fake MongoDB boundary.
- [Gemini adapter tests](../src/lib/gemini.test.ts) add four cases for invalid output, rate limits and retry limits. They inject a fake caller.
- [Achievement form tests](../tests/achievement-form.spec.ts) add two browser cases for validation and recovery from a failed submit. The recovery case verifies that the form keeps its text and consent, retries with the same request ID, and renders one saved entry. The API responses are mocked.

## Release priorities

1. Fix the session recovery flow and verify that re-authentication preserves the draft. Add code expiry, rotation and revocation checks.
2. Deduplicate before calling Gemini. Verify concurrent retries with a provider call counter and real MongoDB.
3. Verify hosting, monitoring, backup and restore, and data retention before collecting real client submissions. Repeat the browser flow on representative phones and browsers.

## Earlier QA evidence

The [original QA PDF](../output/pdf/evidence-mapper-qa-report.pdf), dated 11 December 2026, records a separate test run. Its 320px fixture originally widened the document to 361px. The fix brought it back to 320px, as shown in the [before screenshot](../output/pdf/evidence-mobile-before.png) and [after screenshot](../output/pdf/evidence-mobile-after.png). The PDF also records its own live Gemini and MongoDB workflow check. The earlier results are outside the current run’s test counts.
