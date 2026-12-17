# Evidence Mapper on n8n Cloud

The app still sends the first review email after saving a match below 0.70. The three scheduled workflows cover the manager configured in `PUBLIC_REVIEW_WORKSPACE_ID`, including public client entries assigned to that manager. They exclude tagged demo records. Times use Asia/Kolkata.

| Import file | Schedule | Result |
| --- | --- | --- |
| EB1A-Manager-Escalation.json | Every hour | Retry up to 10 due original alerts. Accepted alerts are skipped. |
| EB1A-Review-Reminder.json | Every two hours at minute 15 | Send one reminder per eligible entry at least 24 hours after creation, up to 10 per run. Requires an accepted initial alert and no saved review. |
| EB1A-Daily-Report.json | 9 AM | Email yesterday's submission and low-confidence totals plus the current pending count. |

## Connect

1. Deploy this version of Evidence Mapper to a public HTTPS host. Set `APP_ORIGIN` to the exact origin without a trailing slash. Configure the server variables from `.env.example` in your hosting dashboard. Keep the Atlas and Resend credentials on the application server. Rotate previously shared credentials first.
2. Use the same random `N8N_AUTOMATION_SECRET` in the hosting environment and in an n8n **Templated Custom Auth** credential. Use the template `{"headers":{"X-Evidence-Automation":"{{api_key}}"}}` and store the secret as the credential's `api_key` value. Keep secrets out of workflow JSON. Use a separate credential for each environment.
3. In n8n open **Personal** and select the existing draft. Only if it is missing, create a workflow and choose **… → Import JSON** (or **Import from File**). Select one JSON file from this folder.
4. Open its HTTP Request node. Replace only `https://your-app.example` with the deployed origin. Check the host before attaching your credential. Select the templated credential and save.
5. Click **Execute workflow**. Confirm that the HTTP result includes `preview: true` and `accepted: 0`. Manual previews read counts without sending email. A 401 indicates a secret mismatch. A 503 can indicate missing manager settings, invalid manager access or a database outage.
6. Publish only when ready to send real emails. Repeat for the other files. Keep the mode expression unchanged. The server defaults to preview and requires `mode=live` for mail.

These schedules use about 518 executions over 14 days before manual tests. They require no n8n access to MongoDB. If you already schedule `npm run alerts`, it covers retries across all workspaces, so you can skip publishing the hourly retry workflow. Check failed executions in n8n and compare with Resend logs before manually resending any uncertain message.

## Employer verification deployment

1. Deploy the application to the exact HTTPS origin configured as `APP_ORIGIN`, without a trailing slash. Keep `EMPLOYER_MAIL_ENABLED=false` during setup. Rotate previously disclosed database and provider credentials. Use a verified sender in `EMPLOYER_FROM_EMAIL` and a fresh `RESEND_API_KEY`.
2. Configure a distinct random `EMPLOYER_SIGNING_SECRET` (at least 32 random bytes) and `N8N_AUTOMATION_SECRET`. Keep keys server-side. Changing the signing key invalidates outstanding links. Have the trusted proxy overwrite X-Real-IP and redact request bodies, credentials and URL fragments from diagnostics.
3. Configure Resend's signed webhook at `/api/employer/events` for delivery, bounce, complaint, failed and suppressed events. Set `EMPLOYER_WEBHOOK_SECRET` from that endpoint. See [Resend verification](https://resend.com/docs/webhooks/verify-webhooks-requests). Review mailbox permissions and data retention before production.
4. Use the unpublished EB1A-Employer-Verification workflow or import the matching JSON once. Replace the example host. Configure the HTTP node with the existing X-Evidence-Automation header credential. Never put a secret in workflow JSON. Manual runs return aggregate preview counts only. The default schedule uses 288 executions per day. Check the available quota and slow the schedule before publishing if needed. Production polls every five minutes for up to ten due messages. The application alone sends mail.
5. With test addresses in a staging workspace, approve the same recipient and statement as applicant and manager. Enable the mail switch in staging and exercise live mode. Check that a forwarded link displays no claim, the original recipient gets the code, and a reply stops reminders. Publish the production workflow and enable the switch only after testing. Keep the public intake manager assignment configured.
6. Invitations expire 14 days after consent. Two reminders are scheduled three days apart. Uncertain sends retry with the same provider key for up to 23 hours. Reconcile blocked sends in Resend before taking action. For rollback, switch employer mail off and pause the workflow. Revoke open requests in the dashboard to invalidate existing sessions. Previously delivered email cannot be recalled.

Run `npm test` with `TEST_LOCAL_MONGODB_URI` set to a disposable loopback MongoDB URI in the form `mongodb://127.0.0.1:PORT/` for the optional integration test. It creates a random test database, uses mocked email and drops only that database on exit.
