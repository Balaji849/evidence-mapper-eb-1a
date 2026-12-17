import { test, expect } from "@playwright/test";

test("applicant and manager review the same verification on mobile", async ({ page }) => {
  const claim = "I designed a retry process for failed payments.";
  const id = "a".repeat(24);
  const entry = {
    id,
    achievementText: claim,
    criterionId: null,
    criterionTitle: null,
    reason: "No clear match.",
    confidence: "low",
    proofItems: [],
    status: "Needs proof",
    managerNote: "",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  let role = "client";
  let row: Record<string, unknown> | undefined;
  await page.setViewportSize({ width: 320, height: 720 });
  await page.route("**/api/session", (r) => r.fulfill({ json: { role } }));
  await page.route("**/api/entries", (r) => r.fulfill({ json: [entry] }));
  await page.route("**/api/verifications", (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: row ? [row] : [] });
    const input = r.request().postDataJSON();
    if (input.action === "consent") {
      expect(input.claim).toBe(claim);
      expect(input.consent).toBe(true);
      row = {
        ...input,
        revision: "b".repeat(64),
        history: [],
        status: "review",
        expiresAt: new Date().toISOString(),
      };
    } else {
      expect(input.revision).toBe(row?.revision);
      row = { ...row, status: "queued" };
    }
    return r.fulfill({ json: row });
  });
  await page.goto("/dashboard");
  await page.getByText("Request a supervisor’s confirmation").click();
  await page.getByLabel("Supervisor’s work email").fill("supervisor@example.org");
  await page.getByLabel(/I authorize sharing/).check();
  await page.getByText("Submit for manager approval").click();
  await expect(page.getByText("Awaiting manager approval", { exact: true })).toBeVisible();
  role = "manager";
  await page.goto("/manager");
  await expect(page.getByText("supervisor@example.org")).toBeVisible();
  await page.getByText("Approve recipient and statement").click();
  await expect(page.getByText("Invitation queued")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("redaction precedes consent and edits clear it", async ({ page }) => {
  const posted: string[] = [];
  await page.route("**/api/**", (r) => {
    const body = r.request().postData();
    if (body) posted.push(body);
    return r.fulfill({ json: r.request().url().endsWith("session") ? { role: "client" } : [] });
  });
  await page.goto("/#workspace");
  const field = page.getByLabel("Achievement description");
  const consent = page.getByRole("checkbox", { name: /I agree to send/ });
  await field.fill("I designed Project Orion for test@example.org.");
  await expect(consent).toBeDisabled();
  await page.getByText("Replace flagged details in draft").click();
  await consent.check();
  await field.fill("I designed a process for handling payment retries.");
  await expect(consent).not.toBeChecked();
  expect(posted).toEqual([]);
  await consent.check();
  await page.getByRole("button", { name: "Analyze achievement" }).click();
  await expect.poll(() => posted.length).toBe(1);
  expect(posted[0]).not.toMatch(/Orion|example.org/);
});

test("forwarded link shows no claim before OTP", async ({ page }) => {
  const claim = "I designed the retry process.";
  const actions: string[] = [];
  await page.route("**/api/employer", (r) => {
    const data = r.request().postDataJSON();
    actions.push(data.action);
    return r.fulfill({ json: data.action === "verify" ? { claim, session: "mock" } : { saved: true } });
  });
  await page.goto("/verify#test");
  await expect(page.getByText(claim)).toHaveCount(0);
  expect(actions).toEqual([]);
  await page.getByText("Email me a code").click();
  await page.getByLabel(/Six-digit code/).fill("123456");
  await page.getByText("View statement").click();
  await expect(page.getByText(claim)).toBeVisible();
  await page.getByText("Confirm this statement").click();
  await page.getByText("Submit final response").click();
  await expect(page.getByText("Response recorded")).toBeVisible();
  expect(actions).toEqual(["request", "verify", "respond"]);
});
