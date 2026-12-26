import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage();
  await page.goto(`${process.env.RECOVERY_TEST_WEB}/auth/recover`);
  await page.getByRole("heading", { name: "Recovery Unavailable", exact: true }).waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Send Recovery Email", exact: true }).count(),
    0
  );
  await page.getByRole("link", { name: "Back to Sign In", exact: true }).press("Enter");
  await page.waitForURL("**/auth/sign-in");
} finally {
  await browser.close();
}
