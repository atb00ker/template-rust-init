import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

function replace(text, anchor, value) {
  if (!text.includes(anchor)) throw new Error(`Missing account web integration anchor ${anchor}`);
  return text.replace(anchor, value);
}

async function edit(root, file, change) {
  const path = join(root, file);
  await writeFile(path, change(await readFile(path, "utf8")));
}

const wasmTools = `
      - name: Install vault WebAssembly target
        run: rustup target add wasm32-unknown-unknown

      - name: Install wasm-bindgen
        uses: taiki-e/install-action@796b71f44efba433c90f3fb578eeb2fc2e0c364c # v2.91.2
        with:
          tool: wasm-bindgen-cli@0.2.130
`;

export async function addAccountWeb(root, revision) {
  if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error("An immutable RSAuth commit is required.");

  await edit(root, "apps/web/package.json", (text) => {
    const web = JSON.parse(text);
    web.dependencies = {
      "@rsauth/contracts": `github:atb00ker/rsauth#${revision}&path:packages/contracts`,
      "@serenity-kit/opaque": "1.1.0",
      ...web.dependencies,
      "openid-client": "6.9.1",
      zod: "4.6.7",
    };
    web.devDependencies["playwright-core"] = "1.66.1";
    web.devDependencies.tsx = "4.23.16";
    for (const command of ["dev", "build", "type-check"]) {
      web.scripts[command] = `node scripts/prepare-account-vault.mjs && ${web.scripts[command]}`;
    }
    return `${JSON.stringify(web, null, 2)}\n`;
  });

  await edit(root, "apps/web/scripts/prepare-account-vault.mjs", (text) =>
    replace(text, "RSAUTH_REVISION", revision)
  );

  const vaultSource = `../../.run/account-vault/${revision}/packages/vault/ts/index.ts`;
  await edit(root, "apps/web/tsconfig.json", (text) =>
    replace(
      text,
      '"@web/*": ["./src/*"]',
      `"@web/*": ["./src/*"],
      "@account-vault": [
        "${vaultSource}"
      ]`
    )
  );
  // tsx uses esbuild's platform package without needing its optional install script.
  await edit(root, "pnpm-workspace.yaml", (text) =>
    replace(text, "  - protobufjs", "  - protobufjs\n  - esbuild")
  );
  await edit(root, "apps/web/rsbuild.config.ts", (text) => {
    let next = replace(
      text,
      'meta: { "theme-color": "#f5f5f5" }',
      'meta: { "theme-color": "#f5f5f5", referrer: "no-referrer" }'
    );
    next = replace(
      next,
      "port: 4000,",
      'port: 4000,\n    headers: { "Referrer-Policy": "no-referrer" },'
    );
    return replace(
      next,
      "alias: {",
      `alias: {
      "@account-vault": path.join(
        import.meta.dirname,
        "${vaultSource}"
      ),`
    );
  });

  await edit(
    root,
    "apps/web/.env.example",
    (text) =>
      `${text.trimEnd()}\n# The exact web origin used by recovery and email sign-in links.\nPUBLIC_ACCOUNT_ORIGIN=http://localhost:4000\n`
  );
  await edit(root, "apps/web/src/routes/index.tsx", (text) => {
    let next = replace(
      text,
      "import HomePage",
      'import { AccountPages, accountPath } from "@web/account/pages";\nimport { AccountGate, AccountProvider } from "@web/account/session";\nimport HomePage'
    );
    next = replace(next, "    <Routes>", "    <AccountProvider>\n      <Routes>");
    next = replace(
      next,
      "      <Route path={path.home} element={<HomePage />} />",
      `        <Route
          path={path.home}
          element={
            <AccountGate>
              <HomePage />
            </AccountGate>
          }
        />
        <Route path={accountPath.root} element={<AccountPages />} />`
    );
    next = replace(
      next,
      "      <Route path={path.notFound}",
      "        <Route path={path.notFound}"
    );
    return replace(next, "    </Routes>", "      </Routes>\n    </AccountProvider>");
  });

  await edit(root, ".github/workflows/code-quality.yml", (text) => {
    let next = replace(
      text,
      "  # Cheap checks on the smallest runner (1 vCPU, no Docker, no Rust), so they fail fast.",
      "  # The generated account client builds its pinned vault WebAssembly sources."
    );
    next = replace(
      next,
      "    runs-on: ubuntu-slim\n    timeout-minutes: 10",
      "    runs-on: ubuntu-latest\n    timeout-minutes: 15"
    );
    const tools = wasmTools
      .replaceAll(
        "        run: rustup",
        "        if: needs.scope.outputs.web == 'true'\n        run: rustup"
      )
      .replaceAll(
        "        uses: taiki",
        "        if: needs.scope.outputs.web == 'true'\n        uses: taiki"
      );
    return replace(next, "      - name: Type check\n", `${tools}\n      - name: Type check\n`);
  });
  const nativeWorkflow = ".github/workflows/native.yml";
  if (existsSync(join(root, nativeWorkflow))) {
    await edit(root, nativeWorkflow, (text) =>
      text.replaceAll("      - name: Cache Cargo\n", `${wasmTools}\n      - name: Cache Cargo\n`)
    );
  }
  for (const name of ["dca", "apk"]) {
    const file = `apps/${name}/tauri.conf.json`;
    if (existsSync(join(root, file))) {
      await edit(root, file, (text) =>
        text.replaceAll(`"script-src": "'self'"`, `"script-src": "'self' 'wasm-unsafe-eval'"`)
      );
    }
  }
}
