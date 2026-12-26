import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { authRoutes, codeForServer } from "@rsauth/contracts";
import { chromium } from "playwright-core";
import { recoveryFixture } from "./recovery-fixture.mjs";
import { checkDeviceOnlyVault } from "./recovery-vault.mjs";

const { RECOVERY_TEST_API, RECOVERY_TEST_WEB, RECOVERY_TEST_MAILBOX, RECOVERY_TEST_SETUP_TOKEN } =
  process.env;
const fixture = recoveryFixture(RECOVERY_TEST_API, RECOVERY_TEST_MAILBOX);
const email = "recovery@example.test";
const username = "recovery_admin";
const firstPassword = "a local test password";
const codePassword = "a new password from the code";
const linkPassword = "a new password from the link";
const timeout = 20_000;

async function screenshot(page, name) {
  const directory = process.env.RECOVERY_EVIDENCE_DIR;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: join(directory, name) });
}

async function show(page, name) {
  await page.getByRole("heading", { name, exact: true }).waitFor({ state: "visible", timeout });
}

async function safeLanding(page, link) {
  try {
    await page.goto(link);
    await page.waitForFunction(() => location.hash === "", undefined, { timeout });
  } catch {
    throw new Error("the recovery landing did not clear the fragment");
  }
}

async function choosePassword(page, password) {
  await page.getByLabel("New Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm New Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Set Password", exact: true }).click();
  await show(page, "Password Updated");
}

async function checkRevoked(token) {
  await fixture.request(authRoutes.me, { method: "GET", token, status: 401 });
}

async function requestRecovery(page) {
  await page.goto(`${RECOVERY_TEST_WEB}/auth/sign-in`);
  await page.getByText("Forgot password?", { exact: true }).click();
  await page.getByLabel("Email Address", { exact: true }).fill(email);
  const oldMail = await fixture.snapshot();
  await page.getByRole("button", { name: "Send Recovery Email", exact: true }).click();
  await show(page, "Check Your Email");
  await page.waitForFunction(() => document.activeElement?.textContent === "Check Your Email");
  await page.keyboard.press("Tab");
  assert.ok(
    await page
      .getByLabel("Recovery Code", { exact: true })
      .evaluate((field) => document.activeElement === field),
    "keyboard focus should move to the code field"
  );
  return fixture.mailAfter(oldMail, email, "Reset your password");
}

const { data: setup } = await fixture.request(authRoutes.setup, { method: "GET" });
assert.equal(setup.passwordRecovery, true, "the test deployment must enable password recovery");
assert.equal(setup.administratorPasswordEnrollment, true);
const token = await fixture.register(username, firstPassword, RECOVERY_TEST_SETUP_TOKEN);
await fixture.confirmEmail(username, firstPassword, token, email);
const recoveryCodes = await fixture.enrollAuthenticator(username, firstPassword, token);

const unknown = await fixture.request(authRoutes.passwordForgot, {
  body: { email: "unknown@example.test" },
  status: 202,
});
const firstMail = await fixture.snapshot();
const known = await fixture.request(authRoutes.passwordForgot, {
  body: { email },
  status: 202,
});
assert.deepEqual(unknown, known, "the public recovery start must not disclose eligibility");
const replacedMail = await fixture.mailAfter(firstMail, email, "Reset your password");

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const offline = await browser.newPage();
  await offline.route("**/api/auth/setup", (route) => route.abort("internetdisconnected"));
  await offline.goto(`${RECOVERY_TEST_WEB}/auth/recover`);
  await offline.getByRole("alert").waitFor({ state: "visible", timeout });
  assert.equal(
    await offline.getByRole("button", { name: "Send Recovery Email", exact: true }).count(),
    0
  );
  await offline.close();

  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const mail = await requestRecovery(page);
  await screenshot(page, "check-your-email-desktop.png");
  const replaced = await fixture.request(authRoutes.passwordReset, {
    body: { token: new URL(fixture.linkFrom(replacedMail)).hash.slice("#token=".length) },
    status: 401,
  });
  assert.equal(replaced.code, "INVALID_CODE");
  const code = fixture.codeFrom(mail);
  assert.equal(await codeForServer("https://different.example.test", code), null);
  await page.getByLabel("Recovery Code", { exact: true }).fill(code);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await choosePassword(page, codePassword);
  await checkRevoked(token);
  assert.equal(await fixture.passwordProof(username, firstPassword), null);

  const step = await fixture.login(username, codePassword, 202);
  assert.equal(step.status, "mfa_required");
  assert.ok(step.factors.includes("recovery_code"));
  const { data: intermediate } = await fixture.request(authRoutes.mfaVerify, {
    body: { challenge: step.challenge, code: recoveryCodes[0] },
  });
  const replay = await fixture.request(authRoutes.passwordReset, {
    body: { token: new URL(fixture.linkFrom(mail)).hash.slice("#token=".length) },
    status: 401,
  });
  assert.equal(replay.code, "INVALID_CODE");

  const before = await fixture.snapshot();
  await fixture.request(authRoutes.passwordForgot, { body: { email }, status: 202 });
  const newMail = await fixture.mailAfter(before, email, "Reset your password");
  const link = fixture.linkFrom(newMail);
  const wrongOrigin = new URL(link);
  wrongOrigin.hostname = "localhost";
  const wrongSite = await browser.newPage();
  let foreignProofRequests = 0;
  wrongSite.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith(authRoutes.passwordReset)) {
      foreignProofRequests += 1;
    }
  });
  await safeLanding(wrongSite, wrongOrigin.href);
  await show(wrongSite, "Link Unavailable");
  await wrongSite.close();
  assert.equal(foreignProofRequests, 0, "an untrusted landing must not forward a token");

  const cleanBrowser = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const landing = await cleanBrowser.newPage();
  await safeLanding(landing, link);
  await landing.getByRole("button", { name: "Continue", exact: true }).click();
  await choosePassword(landing, linkPassword);
  await screenshot(landing, "password-updated-mobile.png");
  await checkRevoked(intermediate.token);
  assert.equal(await fixture.passwordProof(username, codePassword), null);

  // A fresh browser sign-in uses the updated credential, and sign-out calls the real RSAuth route.
  await landing.goto(`${RECOVERY_TEST_WEB}/auth/sign-in`);
  await landing.locator('input[autocomplete="username"]').fill(username);
  await landing.locator('input[autocomplete="current-password"]').fill(linkPassword);
  const [passwordAccepted] = await Promise.all([
    landing.waitForResponse(
      (response) =>
        response.url().endsWith(authRoutes.opaqueLoginFinish) && response.status() === 202
    ),
    landing.getByRole("button", { name: "Sign In", exact: true }).click(),
  ]);
  const challenge = (await passwordAccepted.json()).data.challenge;
  const spentCode = await fixture.request(authRoutes.mfaVerify, {
    body: { challenge, code: recoveryCodes[0] },
    status: 401,
  });
  assert.equal(spentCode.code, "INVALID_CODE");
  const codeField = landing.getByLabel("Authenticator or Recovery Code", { exact: true });
  try {
    await codeField.fill(recoveryCodes[1]);
  } catch {
    throw new Error("could not enter the test second factor");
  }
  const [signed] = await Promise.all([
    landing.waitForResponse(
      (response) => response.url().endsWith(authRoutes.mfaVerify) && response.status() === 200
    ),
    landing.getByRole("button", { name: "Verify", exact: true }).click(),
  ]);
  const session = (await signed.json()).data.token;
  await landing.getByText("Signed in as", { exact: false }).waitFor({ state: "visible", timeout });
  const { data: serverVault } = await fixture.request(authRoutes.vault, {
    method: "GET",
    token: session,
  });
  assert.ok(serverVault.slots.some((slot) => slot.kind === "server"));
  await checkDeviceOnlyVault(fixture, session, RECOVERY_TEST_API);
  const [logout] = await Promise.all([
    landing.waitForResponse((response) => response.url().endsWith(authRoutes.logout)),
    landing.getByRole("button", { name: "Sign Out", exact: true }).click(),
  ]);
  assert.equal(logout.status(), 204);
  await checkRevoked(session);
} finally {
  await browser.close();
}
const expiryStart = await fixture.snapshot();
const expiry = await fixture.request(authRoutes.passwordForgot, { body: { email }, status: 202 });
const expiryMail = await fixture.mailAfter(expiryStart, email, "Reset your password");
await new Promise((resolve) => setTimeout(resolve, (expiry.data.expiresInSecs + 1) * 1000));
const expiredProof = await fixture.request(authRoutes.passwordReset, {
  body: { token: new URL(fixture.linkFrom(expiryMail)).hash.slice("#token=".length) },
  status: 401,
});
assert.equal(expiredProof.code, "INVALID_CODE");

let throttled = false;
for (let retry = 0; retry < 15; retry += 1) {
  const result = await fixture.request(authRoutes.passwordForgot, {
    body: { email: "unknown@example.test" },
    status: [202, 429],
  });
  if (result.code === "RATE_LIMITED") {
    throttled = true;
    break;
  }
}
assert.ok(throttled, "the provider should throttle repeated recovery starts");

process.stdout.write(
  "Passed recovery by code and link, trusted-origin and expiry checks, replay rejection, throttling, retained MFA, session revocation, fresh sign-in and sign-out, and both vault modes.\n"
);
