import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import fixtureData from "../src/data/invoices.json" with { type: "json" };
async function open(page: Page, id = "SYN-2026-2048") {
  await page.goto(`/#investigation/${id}`);
  await expect(
    page.getByRole("heading", { name: id, exact: true }),
  ).toBeVisible();
}
async function investigate(page: Page) {
  await page.getByRole("button", { name: "Investigate exception" }).click();
  await expect(
    page.getByRole("button", { name: "Review correction", exact: true }),
  ).toBeVisible();
}
async function evidence(page: Page, id: string) {
  await page.getByRole("button", { name: id, exact: true }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
}
test("complete resolution journey, persistence, audit and screenshots", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page);
  await investigate(page);
  await evidence(page, "E01");
  await evidence(page, "E02");
  fs.mkdirSync("docs/screenshots", { recursive: true });
  await page.screenshot({
    path: "docs/screenshots/slide-4-investigation.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Review correction", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Approve & revalidate draft" }),
  ).toBeDisabled();
  await page
    .getByLabel("Reviewer comments")
    .fill("Verified recipient identifier against E02.");
  await page.getByLabel("I have opened").check();
  await page.screenshot({
    path: "docs/screenshots/slide-3-review.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Approve & revalidate draft" })
    .click();
  await expect(
    page.getByText("Exception resolved · simulated validation passed."),
  ).toBeVisible();
  await page.getByRole("button", { name: "View audit history" }).click();
  await expect(
    page.getByRole("heading", { name: "Human approval recorded", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Exception resolved", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.reload();
  await expect(
    page.getByText("Exception resolved · simulated validation passed."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Resolution analytics", exact: true })
    .click();
  await page.getByRole("button", { name: "Run fixture evaluation" }).click();
  await expect(
    page.getByText("32 / 32 expected outcomes matched"),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/slide-5-analytics.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("rejects a recommendation and escalates uncertain evidence", async ({
  page,
}) => {
  await open(page);
  await investigate(page);
  await page
    .getByRole("button", { name: "Reject recommendation", exact: true })
    .click();
  await expect(
    page.getByText(
      "Recommendation rejected. The original record is unchanged.",
    ),
  ).toBeVisible();
  await open(page, "SYN-2026-2054");
  await page.getByRole("button", { name: "Investigate exception" }).click();
  await expect(
    page.getByText("Needs escalation", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Review correction", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Escalate", exact: true }).click();
  await expect(
    page.getByText("Exception escalated for specialist review."),
  ).toBeVisible();
});
test("live service failure offers demo and manual fallback", async ({
  page,
}) => {
  await open(page);
  await page.getByLabel("Investigation mode").selectOption("live");
  await page.route("**/api/investigate", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: "Live AI unavailable. Choose demo mode or continue manually.",
      }),
    }),
  );
  await page.getByRole("button", { name: "Investigate exception" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Live AI unavailable" }),
  ).toBeVisible();
  await page.unroute("**/api/investigate");
  await page.getByLabel("Investigation mode").selectOption("demo");
  await investigate(page);
});
test("failed validation stays open and can be corrected", async ({ page }) => {
  await open(page);
  await investigate(page);
  await evidence(page, "E01");
  await evidence(page, "E02");
  await page
    .getByRole("button", { name: "Review correction", exact: true })
    .click();
  await page.getByLabel("Corrected Recipient GSTIN").fill("bad");
  await page
    .getByLabel("Reviewer comments")
    .fill("Testing an invalid edited value");
  await page.getByLabel("I have opened").check();
  await page
    .getByRole("button", { name: "Approve & revalidate draft" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Simulated validation failed" }),
  ).toBeVisible();
  await expect(
    page.getByText("Exception resolved · simulated validation passed."),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Edit correction", exact: true })
    .click();
  await page.getByLabel("Corrected Recipient GSTIN").fill("27SYNTH1000X1ZA");
  await page.getByLabel("I have opened").check();
  await page
    .getByRole("button", { name: "Approve & revalidate draft" })
    .click();
  await expect(
    page.getByText("Exception resolved · simulated validation passed."),
  ).toBeVisible();
});
test("malformed invoice total fails revalidation without crashing or losing the draft", async ({ page }) => {
  await open(page, "SYN-2026-2050");
  await investigate(page);
  await evidence(page, "E01");
  await page.getByRole("button", { name: "Review correction", exact: true }).click();
  await page.getByLabel(/Corrected Invoice total/).fill("12.50");
  await page.getByLabel("Reviewer comments").fill("Test malformed paise input.");
  await page.getByLabel("I have opened").check();
  await page.getByRole("button", { name: "Approve & revalidate draft" }).click();
  await expect(page.getByRole("heading", { name: "Simulated validation failed" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Simulated validation failed" })).toBeVisible();
  await expect(page.getByText("Exception resolved · simulated validation passed.")).toHaveCount(0);
});
test("manual workflow can produce an approved draft", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Continue manually" }).click();
  await evidence(page, "E01");
  await page.getByRole("tab", { name: "Customer master" }).click();
  await evidence(page, "E02");
  await page
    .getByLabel("Proposed value", { exact: true })
    .fill("27SYNTH1000X1ZA");
  await page.getByRole("button", { name: "Save manual proposal" }).click();
  await page
    .getByRole("button", { name: "Review correction", exact: true })
    .click();
  await page.getByLabel("Reviewer comments").fill("Manually verified master.");
  await page.getByLabel("I have opened").check();
  await page
    .getByRole("button", { name: "Approve & revalidate draft" })
    .click();
  await expect(
    page.getByText("Exception resolved · simulated validation passed."),
  ).toBeVisible();
});
test("demo reset removes local activity", async ({ page }) => {
  await open(page);
  await investigate(page);
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Reset local session" }).click();
  await expect(page.getByText("Demo session reset.")).toBeVisible();
  const s = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("taxresolve.session.v1")!),
  );
  expect(s.cases).toEqual({});
});
test("counterbalanced research session isolates guided demo, records feedback, and supports reporting/import", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "User testing", exact: true }).click();
  await page
    .getByLabel("Anonymous participant identifier")
    .fill("P-101");
  await page.getByLabel("I confirm this session uses synthetic data").check();
  await page.getByRole("button", { name: "Start research session" }).click();
  await expect(page.getByText("Active session: P-101")).toBeVisible();

  const variants: string[] = [];
  for (let n = 0; n < 2; n++) {
    await page.getByRole("button", { name: "Start next task" }).click();
    // Guided demo must be hidden during active research task
    await expect(
      page.getByRole("region", { name: "Guided workflow" }),
    ).toHaveCount(0);
    const active = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("taxresolve.session.v1")!).trials.at(-1),
    );
    variants.push(active.variant);
    if (active.variant === "A") {
      await expect(
        page.getByRole("button", { name: "Investigate exception" }),
      ).toBeDisabled();
      await page.getByRole("button", { name: "Continue manually" }).click();
      await evidence(page, "E01");
      await page.getByRole("tab", { name: "Customer master" }).click();
      await evidence(page, "E02");
      const expected = fixtureData.find((i) => i.id === active.invoiceId)!
        .masters[0].values.gstin;
      await page.getByLabel("Proposed value", { exact: true }).fill(expected);
      await page.getByRole("button", { name: "Save manual proposal" }).click();
    } else {
      await investigate(page);
      await evidence(page, "E01");
      await evidence(page, "E02");
    }
    await page
      .getByRole("button", { name: "Review correction", exact: true })
      .click();
    await page
      .getByLabel("Reviewer comments")
      .fill("Verified against the synthetic customer record.");
    await page.getByLabel("I have opened").check();
    await page
      .getByRole("button", { name: "Approve & revalidate draft" })
      .click();
    await expect(
      page.getByText("Exception resolved · simulated validation passed."),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "User testing", exact: true })
      .click();
  }
  expect(variants[0]).not.toBe(variants[1]);

  await page
    .getByLabel("How easy was it to identify the problem?")
    .selectOption("5");
  await page
    .getByLabel("How clear was the available evidence?")
    .selectOption("4");
  await page
    .getByLabel("How comfortable were you making the correction?")
    .selectOption("5");
  await page
    .getByLabel("What was the most difficult part?")
    .fill("Comparing customer master evidence took careful checking.");
  await page.getByRole("button", { name: "Save feedback" }).click();
  await expect(page.getByText("Feedback saved locally.")).toBeVisible();

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export anonymous JSON" }).click();
  const download = await downloadPromise;
  const jsonPath = (await download.path())!;
  const content = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  expect(content.schemaVersion).toBe(1);
  expect(content.session.participantId).toBe("P-101");
  expect(content.trials).toHaveLength(2);
  expect(
    content.trials.every(
      (t: { correct: boolean; actions: number; completedAt: string }) =>
        t.correct && t.actions > 0 && t.completedAt,
    ),
  ).toBe(true);
  expect(content.trials[1].feedback.easeIdentify).toBe(5);

  const csvPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const csvDownload = await csvPromise;
  const csvText = fs.readFileSync((await csvDownload.path())!, "utf8");
  expect(csvText).toContain("P-101");

  // Verify research reporting and duplicate import protection
  await page.getByRole("tab", { name: "Research reporting" }).click();
  await expect(
    page.getByText("Evidence clarity and source matching"),
  ).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles(jsonPath);
  await expect(page.getByText("Skipped 1 duplicate file(s).")).toBeVisible();
});

test("abandoned research task is recorded and not silently excluded", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "User testing", exact: true }).click();
  await page.getByLabel("I confirm this session uses synthetic data").check();
  await page.getByRole("button", { name: "Start research session" }).click();
  await page.getByRole("button", { name: "Start next task" }).click();
  await page.getByRole("button", { name: "Return to research session" }).click();
  await page
    .getByLabel("Reason for ending task early")
    .fill("Needed specialist clarification");
  await page.getByRole("button", { name: "End incomplete task" }).click();
  await expect(page.getByText("Abandoned", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Research reporting" }).click();
  await expect(page.getByText("0 completed · 1 incomplete")).toBeVisible();
});

test("inbox filters, views, batch demo investigation, and reset work without bulk approval", async ({
  page,
}) => {
  await page.goto("/#inbox/SYN-2026-2048");
  await page.getByLabel("Search invoices").fill("SYN-2026-2050");
  await expect(
    page.getByRole("button", { name: "Investigate", exact: true }),
  ).toHaveCount(1);
  await page
    .getByLabel("Category", { exact: true })
    .selectOption("Recipient GSTIN discrepancy");
  await expect(
    page.getByText("No exceptions match these filters."),
  ).toBeVisible();
  await page.getByLabel("Category", { exact: true }).selectOption("All");
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await downloaded;
  const csv = fs.readFileSync((await download.path())!, "utf8");
  expect(csv).toContain("SYN-2026-2050");
  expect(csv).not.toContain("SYN-2048");

  await page.getByRole("button", { name: /Reset filters/ }).click();
  await page.getByLabel("Select SYN-2026-2048").check();
  await expect(
    page.getByRole("button", { name: /Approve selected/i }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Investigate selected (demo)" })
    .click();
  await expect(
    page.getByRole("cell", { name: "Ready for review" }).first(),
  ).toBeVisible();
  await page.getByRole("tab", { name: /Missing evidence/ }).click();
  await expect(
    page.getByRole("cell", { name: "Missing master" }).first(),
  ).toBeVisible();
});

test("guided demo is dismissible and replayable and evidence request updates audit", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start guided demo" }).click();
  await expect(
    page.getByRole("region", { name: "Guided workflow" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Exit guided demo" }).click();
  await page.getByRole("button", { name: "Overview", exact: false }).click();
  await expect(
    page.getByRole("button", { name: "Replay guided demo" }),
  ).toBeVisible();

  await open(page, "SYN-2026-2054");
  await page
    .getByRole("button", { name: "Request additional evidence" })
    .click();
  await expect(
    page.getByText("Awaiting evidence", { exact: true }).first(),
  ).toBeVisible();
});

test("navigating from page bottom resets scroll to top and history supports illustrative audit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  // Scroll to bottom of overview and click a category link at the bottom
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await page
    .getByRole("button", { name: /Recipient GSTIN discrepancy/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Exception inbox", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Check Resolution history empty state + illustrative audit + investigate action
  await page.getByRole("button", { name: "Resolution history", exact: true }).click();
  await page
    .getByRole("button", { name: "View illustrative audit example" })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: /Illustrative audit example/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page
    .getByRole("button", { name: "Investigate first exception" })
    .click();
  await expect(
    page.getByRole("heading", { name: "SYN-2026-2048", exact: true }),
  ).toBeVisible();
});
for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
])
  test(`responsive layout ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "E-invoice exceptions", exact: true }),
    ).toBeVisible();
    if (viewport.width < 760)
      await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page
      .getByRole("button", { name: "Exception inbox", exact: false })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Exception inbox", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Investigate", exact: true })
      .first()
      .click();
    await investigate(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
