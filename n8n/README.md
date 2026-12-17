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
