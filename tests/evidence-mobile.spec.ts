import { expect, test } from "@playwright/test";
import type { EvidenceEntryDTO } from "../src/lib/schemas";

const fileName = "FictionalEvidence" + "ResearchPublicationRecord".repeat(3) + ".docx";
const fileType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const uploadedAt = "2026-12-01T10:00:00.000Z";
const criterionTitle = "Authorship of scholarly articles";
const entry: EvidenceEntryDTO = {
  id: "fictional-research-entry",
  achievementText: "I co-authored a fictional peer-reviewed article on water quality sensors.",
  criterionId: 6,
  criterionTitle,
  reason: "The description identifies a publication and an author role.",
  confidence: "high",
  proofItems: [{
    id: "fictional-publication-proof",
    label: "Publication and author details",
    files: [{ fileName, fileType, uploadedAt }],
  }],
  status: "Ready for review",
  managerNote: "Check the author's name against the publication.",
  createdAt: uploadedAt,
  updatedAt: uploadedAt,
};

test.use({ viewport: { width: 320, height: 740 } });

test("long evidence results stay below the heading and fill the desktop panel while scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await page.route("**/api/session", route => route.fulfill({ json: { role: "client" } }));
  await page.route("**/api/entries", route => route.fulfill({ json: [1, 2, 3].map(id => ({
    ...entry, id: String(id), reason: entry.reason.repeat(10),
  })) }));
  await page.goto("/#workspace");
  const list = page.locator(".entry-list");
  await expect(list.locator("article")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1536, 1024, 1280]) {
    await page.setViewportSize({ width, height: 864 });
    await list.locator('input[type="file"]').last().evaluate(input => {
      input.focus();
      input.scrollIntoView({ block: "center", behavior: "instant" });
    });
    await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const layout = await list.evaluate(el => {
      const panel = el.closest(".evidence-panel")!;
      const heading = panel.querySelector(".panel-heading")!.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      const rows = el.getBoundingClientRect();
      const last = el.lastElementChild!.getBoundingClientRect();
      return {
        top: heading.top - bounds.top, gap: rows.top - heading.bottom,
        bottom: bounds.bottom - rows.bottom, height: rows.height,
        lastVisible: last.bottom <= rows.bottom + 1, scroll: el.scrollTop,
        panelScroll: panel.scrollTop,
      };
    });
    expect(layout.top).toBeGreaterThan(0);
    expect(layout.gap).toBeGreaterThanOrEqual(0);
    expect(layout.bottom).toBeLessThan(40);
    expect(layout.height).toBeGreaterThan(250);
    expect(layout.lastVisible).toBe(true);
    expect(layout.scroll).toBeGreaterThan(0);
    expect(layout.panelScroll).toBe(0);
  }
});

for (const role of ["client", "manager"] as const) {
  test(`${role} proof file details fit a 320px viewport`, async ({ page }) => {
    await page.route("**/api/session", (route) => route.fulfill({ json: { role } }));
    await page.route("**/api/entries", (route) => route.fulfill({ json: [entry] }));
    await page.goto("/#workspace");

    if (role === "client") {
      await expect(page.getByLabel("Achievement description")).toBeVisible();
    } else {
      await expect(page.getByRole("heading", { name: "Review queue", exact: true })).toBeVisible();
    }

    const card = page.getByRole("article", { name: criterionTitle });
    const details = card.getByRole("list", { name: "File details" });
    await expect(details.getByText(fileName, { exact: true })).toBeVisible();
    await expect(details.getByText(fileType, { exact: false })).toBeVisible();
    await expect(details.locator("time")).toHaveAttribute("datetime", uploadedAt);
    await page.evaluate(() => document.fonts.ready);

    const widths = await details.evaluate((list) => {
      const row = list.closest(".proof-row");
      const card = list.closest("article");
      if (!row || !card) throw new Error("Proof details must be inside the evidence card.");

      const root = document.documentElement;
      const viewportWidth = root.clientWidth;
      const rowBounds = row.getBoundingClientRect();
      const cardBounds = card.getBoundingClientRect();
      const left = Math.max(0, rowBounds.left, cardBounds.left);
      const right = Math.min(viewportWidth, rowBounds.right, cardBounds.right);
      const walker = document.createTreeWalker(list, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let textOverhang = 0;

      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) {
          textOverhang = Math.max(textOverhang, left - rect.left, rect.right - right);
        }
      }

      return { viewportWidth, pageWidth: root.scrollWidth, textOverhang };
    });

    expect(widths.viewportWidth).toBe(320);
    expect(widths.pageWidth, "The page has horizontal overflow").toBeLessThanOrEqual(widths.viewportWidth);
    expect(widths.textOverhang, "The proof file text extends past its card").toBeLessThanOrEqual(1);
  });
}
