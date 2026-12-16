import { expect, test } from "@playwright/test";
import type { CreateEntryRequest, EvidenceEntryDTO } from "../src/lib/schemas";

const achievementText = "I co-authored a fictional peer-reviewed article on water quality sensors.";
const criterionTitle = "Authorship of scholarly articles";
const savedAt = "2026-12-01T10:00:00.000Z";
const savedEntry: EvidenceEntryDTO = {
  id: "fictional-achievement",
  achievementText,
  criterionId: 6,
  criterionTitle,
  reason: "The description identifies a publication and an author role.",
  confidence: "high",
  proofItems: [],
  status: "Needs proof",
  managerNote: "",
  createdAt: savedAt,
  updatedAt: savedAt,
};

test.beforeEach(async ({ page }) => {
  await page.route("**/api/session", (route) => route.fulfill({ json: { role: "client" } }));
});

test("a low score shows requested evidence and the manager email outcome", async ({ page }) => {
  await page.route("**/api/entries", route => route.fulfill({
    json: route.request().method() === "GET" ? [] : {
      ...savedEntry, confidence: "medium", confidenceScore: 0.69, managerAlert: "accepted",
      proofItems: [{ id: "publication", label: "Published article showing your name", files: [] }],
    },
  }));
  await page.goto("/#workspace");
  await page.getByLabel("Achievement description").fill(achievementText);
  await page.getByRole("checkbox", { name: /I agree to send this description/ }).check();
  await page.getByRole("button", { name: "Analyze achievement" }).click();
  const card = page.getByRole("article", { name: criterionTitle });
  await expect(card).toContainText("0.69 match confidence");
  await expect(card).toContainText("Manager review email accepted for delivery");
  await expect(card).toContainText("Published article showing your name");
});

test("the form blocks blank, overlong and unconsented achievements before submitting", async ({ page }) => {
  let submitRequests = 0;
  await page.route("**/api/entries", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: [] });
    submitRequests++;
    await route.fulfill({ status: 400, json: { error: "Unexpected submission" } });
  });
  await page.goto("/#workspace");

  const description = page.getByLabel("Achievement description");
  const consent = page.getByRole("checkbox", { name: /I agree to send this description/ });
  const submit = page.getByRole("button", { name: "Analyze achievement" });
  const alert = page.getByRole("region", { name: "Describe an achievement" }).getByRole("alert");

  await submit.click();
  await expect(alert).toContainText("at least 20 characters");
  await expect(description).toBeFocused();

  await description.fill("a".repeat(2001));
  await submit.click();
  await expect(alert).toContainText("at most 2000 characters");
  await expect(description).toBeFocused();

  await description.fill(achievementText);
  await submit.click();
  await expect(alert).toContainText("Confirm how the description will be used before submitting.");
  await expect(consent).toBeFocused();
  expect(submitRequests).toBe(0);
});

test("a failed analysis preserves the form and retries with the same request ID", async ({ page }) => {
  const submissions: CreateEntryRequest[] = [];
  const failure = "Could not reach the analysis service. Try again. Your text is still in the form.";
  await page.route("**/api/entries", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: [] });
    submissions.push(route.request().postDataJSON() as CreateEntryRequest);
    if (submissions.length === 1) return route.fulfill({ status: 503, json: { error: failure } });
    await route.fulfill({ status: 201, json: savedEntry });
  });
  await page.goto("/#workspace");

  const description = page.getByLabel("Achievement description");
  const consent = page.getByRole("checkbox", { name: /I agree to send this description/ });
  const submit = page.getByRole("button", { name: "Analyze achievement" });
  const alert = page.getByRole("region", { name: "Describe an achievement" }).getByRole("alert");
  const card = page.getByRole("article", { name: criterionTitle });

  await description.fill(achievementText);
  await consent.check();
  await submit.click();
  await expect(alert).toHaveText(failure);
  await expect(description).toHaveValue(achievementText);
  await expect(consent).toBeChecked();
  await expect(card).toHaveCount(0);
  expect(submissions).toEqual([{
    achievementText,
    consent: true,
    requestId: expect.stringMatching(/^[0-9a-f]{24}$/),
  }]);

  await submit.click();
  await expect(card).toContainText(achievementText);
  await expect(card).toHaveCount(1);
  await expect(description).toHaveValue("");
  await expect(consent).not.toBeChecked();
  expect(submissions).toEqual([submissions[0], submissions[0]]);
});
