import { test, expect } from "@playwright/test";

test("visitors can submit without a code and keep their draft after an analysis error", async ({ page }) => {
  let starts = 0;
  await page.route("**/api/session", route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { role: null } });
    expect(route.request().postDataJSON()).toEqual({ action: "start", consent: true });
    starts++;
    return route.fulfill({ json: { role: "client", returnCode: "a".repeat(64) } });
  });
  await page.route("**/api/entries", route => route.request().method() === "GET"
    ? route.fulfill({ json: [] })
    : route.fulfill({ status: 503, json: { error: "Please retry analysis." } }));
  await page.goto("/#workspace");
  const description = page.getByLabel("Achievement description");
  await expect(description).toBeVisible();
  await expect(page.getByLabel("Workspace access code")).toBeHidden();
  await expect(page.getByRole("link", { name: "Continue my assessment" })).toHaveAttribute("href", "/dashboard");
  await expect(page.getByRole("link", { name: "Manager login" })).toHaveAttribute("href", "/manager");
  const text = "I reviewed three robotics papers for a conference.";
  await description.fill(text);
  expect(starts).toBe(0);
  await page.getByRole("checkbox", { name: /I agree to send/ }).check();
  const submit = page.getByRole("button", { name: "Analyze achievement" });
  await submit.click();
  await expect(page.getByText("Please retry analysis.")).toBeVisible();
  await expect(description).toHaveValue(text);
  await page.getByText("Save your private code to return later").click();
  await expect(page.getByLabel("Private return code")).toHaveValue("a".repeat(64));
  await submit.click();
  await expect(page.getByText("Please retry analysis.")).toBeVisible();
  expect(starts).toBe(1);
});
