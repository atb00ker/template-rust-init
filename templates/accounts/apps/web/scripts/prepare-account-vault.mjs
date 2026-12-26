import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const revision = "RSAUTH_REVISION";
const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cache = resolve(web, "../../.run/account-vault");
const checkout = join(cache, revision);
const ready = (source) =>
  ["rsauth_vault_wasm.js", "rsauth_vault_wasm.d.ts", "rsauth_vault_wasm_bg.wasm"].every((file) =>
    existsSync(join(source, "packages/vault/pkg", file))
  );

if (!ready(checkout)) {
  mkdirSync(cache, { recursive: true });
  const source = mkdtempSync(join(cache, "build-"));
  const run = (command, args, options = {}) =>
    execFileSync(command, args, { cwd: source, stdio: "inherit", ...options });
  try {
    run("git", ["init", "--quiet"]);
    run("git", [
      "fetch",
      "--quiet",
      "--depth=1",
      "https://github.com/atb00ker/rsauth.git",
      revision,
    ]);
    run("git", ["checkout", "--quiet", "--detach", "FETCH_HEAD"]);
    const selected = run("git", ["rev-parse", "HEAD"], { stdio: "pipe", encoding: "utf8" }).trim();
    if (selected !== revision) throw new Error("Unexpected RSAuth vault revision.");
    const manifest = readFileSync(join(source, "Cargo.toml"), "utf8");
    const bindgen = /^wasm-bindgen = "=([^"]+)"/m.exec(manifest)?.[1];
    let installed;
    try {
      installed = run("wasm-bindgen", ["--version"], { stdio: "pipe", encoding: "utf8" }).trim();
    } catch {
      throw new Error(`Install wasm-bindgen-cli ${bindgen} to build the account vault.`);
    }
    if (!bindgen || installed !== `wasm-bindgen ${bindgen}`) {
      throw new Error(`The account vault requires wasm-bindgen-cli ${bindgen}.`);
    }

    const target = process.env.CARGO_TARGET_DIR
      ? resolve(process.env.CARGO_TARGET_DIR)
      : join(cache, "target");
    run(
      "cargo",
      [
        "build",
        "--locked",
        "--release",
        "--target",
        "wasm32-unknown-unknown",
        "-p",
        "rsauth-vault-wasm",
      ],
      {
        env: {
          ...process.env,
          CARGO_TARGET_DIR: target,
          CARGO_PROFILE_RELEASE_STRIP: "false",
          CARGO_PROFILE_RELEASE_LTO: "true",
          CARGO_PROFILE_RELEASE_CODEGEN_UNITS: "1",
        },
      }
    );
    run("wasm-bindgen", [
      "--target",
      "web",
      "--out-dir",
      "packages/vault/pkg",
      join(target, "wasm32-unknown-unknown/release/rsauth_vault_wasm.wasm"),
    ]);
    try {
      renameSync(source, checkout);
    } catch (error) {
      if (!ready(checkout)) throw error;
    }
  } finally {
    rmSync(source, { recursive: true, force: true });
  }
}
