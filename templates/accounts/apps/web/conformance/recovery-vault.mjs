import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  authRoutes,
  codeForServer,
  enrollPassword,
  redeemPasswordRecovery,
} from "@rsauth/contracts";
import * as opaque from "@serenity-kit/opaque";

export async function checkDeviceOnlyVault(fixture, administrator, server) {
  const revision = process.env.RECOVERY_TEST_REVISION;
  assert.match(revision, /^[0-9a-f]{40}$/);
  const root = resolve("../../.run/account-vault", revision, "packages/vault");
  const sdk = await import(pathToFileURL(resolve(root, "ts/index.ts")).href);
  await sdk.loadVault(await readFile(resolve(root, "pkg/rsauth_vault_wasm_bg.wasm")));

  const username = "private_account";
  const email = "private-account@example.test";
  const oldPassword = "a local private vault password";
  const password = "a changed private vault password";
  const post = (route, body) => fixture.request(route, { body });
  const { data: invite } = await fixture.request(authRoutes.inviteUser, {
    token: administrator,
    body: { username, displayName: "Private Account", role: "user" },
    status: 201,
  });
  await enrollPassword(post, opaque.client, invite.enrollment, oldPassword);
  const first = await fixture.login(username, oldPassword);
  await fixture.confirmEmail(username, oldPassword, first.token, email);

  const keys = sdk.generateKeys();
  const recovery = sdk.newRecoveryKey();
  const recoverySlot = sdk.recoverySlot(keys, sdk.newSlotId(), "Test Recovery Key", recovery);
  const passwordSlot = sdk.passwordSlot(
    keys,
    sdk.newSlotId(),
    "Test Password",
    await fixture.passwordExportKey(username, oldPassword)
  );
  const { data: next } = await fixture.request(authRoutes.vaultNext, {
    method: "GET",
    token: first.token,
  });
  const { data: header } = await fixture.request(authRoutes.vault, {
    token: first.token,
    body: sdk.createVault(
      keys,
      sdk.generateIdentity(invite.user.id),
      [recoverySlot, passwordSlot],
      null,
      next.epoch
    ),
    status: 201,
  });

  const content = { text: "existing private data" };
  const envelope = sdk.sealValue(keys, "conformance/v1", "fixture", "one", content);
  const before = await fixture.snapshot();
  await fixture.request(authRoutes.passwordForgot, { body: { email }, status: 202 });
  const message = await fixture.mailAfter(before, email, "Reset your password");
  const code = await codeForServer(server, fixture.codeFrom(message));
  assert.ok(code, "the mail must bind to the disposable server");
  const proof = await redeemPasswordRecovery(post, { email, code });
  assert.equal(proof.contentNeedsKey, true);
  const updated = await enrollPassword(post, opaque.client, proof.enrollment, password);
  assert.equal(updated.contentNeedsKey, true);

  const fresh = await fixture.login(username, password);
  const { data: current } = await fixture.request(authRoutes.vault, {
    method: "GET",
    token: fresh.token,
  });
  assert.equal(current.kid, header.kid);
  assert.equal(sdk.standing(null, null, current).standing, "locked");
  assert.ok(sdk.findPasswordSlot(current)?.stale);
  const exportKey = await fixture.passwordExportKey(username, password);
  assert.throws(
    () => sdk.open(current, passwordSlot.id, { kind: "password", exportKey }, null),
    (error) => sdk.isVaultError(error, "StalePassword")
  );
  const opened = sdk.open(current, recoverySlot.id, { kind: "recovery_key", recovery }, null);
  assert.deepEqual(sdk.openValue(opened, "conformance/v1", "fixture", "one", envelope), content);
}
