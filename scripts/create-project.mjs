#!/usr/bin/env node
/**
 * Bootstrap a new project from this template.
 *
 * Usage:
 *   node scripts/create-project.mjs <target-dir> --name <project-name> [--scope <@scope>] [--title <Display Name>] [--no-native] [--skip-git-init]
 *
 * Example:
 *   node scripts/create-project.mjs ../my-app --name my-app --title "My App"
 *
 * What it does:
 *   1. Copies the template to <target-dir> (excluding target, node_modules, .git, build output).
 *   2. Rewrites token names across file contents:
 *        app.rustinit -> app.<name>           (Tauri app identifier, letters and digits only)
 *        @rustinit/   -> @<scope>/            (npm workspace scope)
 *        RustInit     -> <title>              (display name; defaults to the project name)
 *        rustinit-    -> <project-name>-      (Cargo package names)
 *        rustinit_    -> <project_name>_      (Rust crate identifiers)
 *        rustinit     -> <project_name>       (database name, root package name)
 *   3. Leaves out what describes the template itself (its brand kit, product docs, this
 *      script) and gives the README a plain header with the new title.
 *   4. With --no-native, leaves out the Tauri apps (apps/dap, apps/apk, apps/ios,
 *      packages/native, native.mk, and their workflow) for API and web only projects.
 *   5. Formats the Rust code again (`cargo fmt`), since new crate names reorder imports.
 *   6. Optionally initializes a fresh git repository.
 */

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, lstat, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const TEMPLATE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const EXCLUDED_DIRS = new Set(["node_modules", ".git", "target", "dist", "out", ".run"]);

// The Tauri apps, left out with --no-native.
const NATIVE_PATHS = [
  "apps/dap",
  "apps/apk",
  "apps/ios",
  "packages/native",
  "native.mk",
  ".github/workflows/native.yml",
];

// The template's own identity: every new project starts without these and adds its own.
const TEMPLATE_ONLY_PATHS = [
  "docs/brand",
  "docs/product",
  "docs/template",
  "scripts/create-project.mjs",
];

const TEMPLATE_DOCS_URL = "https://github.com/atb00ker/template-rust-init/blob/main/docs/template/";

// Files copied as they are: the license notice names the template's copyright holder.
const VERBATIM_FILES = new Set(["LICENSE"]);

// File extensions / names whose contents we rewrite tokens in.
const TEXT_FILE_PATTERN =
  /\.(m?[jt]sx?|json|md|ya?ml|sql|css|html|bru|env|sample|example|rs|toml|lock|sh|py|mk)$/i;
const TEXT_FILE_NAMES = new Set([
  ".gitignore",
  ".nvmrc",
  ".editorconfig",
  ".markdownlintignore",
  "Makefile",
  "Dockerfile",
  "pre-commit",
  "pre-push",
]);

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      if (key === "skip-git-init" || key === "no-native") {
        flags[key] = true;
      } else {
        flags[key] = argv[++i];
      }
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags };
}

function toSnakeCase(name) {
  return name
    .replace(/[-\s]+/g, "_")
    .replace(/[^a-zA-Z0-9_]/g, "")
    .toLowerCase();
}

function toSlug(name) {
  return name
    .replace(/[_\s]+/g, "-")
    .replace(/[^a-zA-Z0-9-]/g, "")
    .toLowerCase();
}

function normalizeScope(scope, slug) {
  const raw = (scope ?? slug).replace(/^@/, "");
  return `@${raw}`;
}

async function collectFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      files.push(...(await collectFiles(join(dir, entry.name))));
    } else {
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

function isTextFile(path) {
  const name = path.split("/").pop() ?? "";
  if (VERBATIM_FILES.has(name)) return false;
  return TEXT_FILE_NAMES.has(name) || TEXT_FILE_PATTERN.test(name);
}

/** Applies `rewrite` to every text file under `root`; returns how many files changed. */
async function rewriteTokens(root, rewrite) {
  let rewritten = 0;
  for (const file of await collectFiles(root)) {
    if (!isTextFile(file)) continue;
    const info = await stat(file);
    if (info.size > 2_000_000) continue;

    const original = await readFile(file, "utf8");
    const updated = rewrite(original);
    if (updated !== original) {
      await writeFile(file, updated);
      rewritten++;
    }
  }
  return rewritten;
}

/** Drops the template's logo header, bootstrap section, and brand link from the README. */
function trimReadme(text, title) {
  const header = `# ${title}\n\nStarted from [Rust Initialization](https://github.com/atb00ker/template-rust-init): a Rust API and a React web app on a clean, domain-driven structure. Describe what this project does here.\n`;
  const body = text.slice(text.indexOf("\n---\n"));
  return `${header}${body}`
    .replace(/\n## Bootstrapping a New Project\n[\s\S]*?\n---\n/, "\n")
    .replace(/^- \*\*Brand and logo\*\*.*\n/m, "")
    .replace(/^- \*\*Product\*\*.*\n/m, "")
    .replace(/\nProjects created with `scripts\/create-project\.mjs`.*\n/, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n+$/, "\n");
}

/** Removes the template's own identity from a new project. */
async function dropTemplateOnly(targetPath, title) {
  for (const rel of TEMPLATE_ONLY_PATHS) {
    await rm(join(targetPath, rel), { recursive: true, force: true });
  }
  const readme = join(targetPath, "README.md");
  await writeFile(readme, trimReadme(await readFile(readme, "utf8"), title));
  // The shared-conventions guide stays in the template; new projects link to it there.
  for (const rel of ["README.md", "CLAUDE.md"]) {
    const file = join(targetPath, rel);
    const text = await readFile(file, "utf8");
    await writeFile(file, text.replaceAll("./docs/template/", TEMPLATE_DOCS_URL));
  }
}

// Keep local credentials, build output and machine-specific hooks out of a new project.
function isPrivatePath(rel) {
  const segments = rel.split("/");
  const name = segments.at(-1);
  if (segments.some((part) => EXCLUDED_DIRS.has(part))) return true;
  if (name === ".env" || name.startsWith(".env.")) return !/^\.env\.(example|sample)$/.test(name);
  if (/\.(env|pem|key)$/i.test(name) || name === "CLAUDE.local.md") return true;
  return rel === ".claude/settings.local.json" || rel === ".husky/_";
}

async function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const target = positionals[0];
  const projectName = flags.name;

  if (!target || !projectName) {
    console.error(
      "Usage: node scripts/create-project.mjs <target-dir> --name <project-name> [--scope <@scope>] [--title <Display Name>] [--no-native] [--skip-git-init]"
    );
    process.exit(1);
  }

  const targetPath = resolve(process.cwd(), target);
  const slug = toSlug(projectName);
  const snake = toSnakeCase(projectName);
  const scope = normalizeScope(flags.scope, slug);
  const title = flags.title ?? projectName;

  if (!/^[a-z][a-z0-9-]*$/.test(slug)) {
    console.error(`Project name must start with a letter: ${projectName}`);
    process.exit(1);
  }

  // Guard: don't clobber a non-empty directory.
  try {
    const existing = await readdir(targetPath);
    if (existing.length > 0) {
      console.error(`Target directory is not empty: ${targetPath}`);
      process.exit(1);
    }
  } catch {
    // Directory does not exist yet; cp will create it.
  }

  console.log(`Creating project "${projectName}" at ${targetPath}`);
  console.log(`  scope:        ${scope}`);
  console.log(`  crate prefix: ${slug}- (${snake}_)`);
  console.log(`  db name:      ${snake}`);
  console.log(`  title:        ${title}`);
  console.log(`  identifier:   app.${snake.replaceAll("_", "")}`);

  await cp(TEMPLATE_ROOT, targetPath, {
    recursive: true,
    filter: async (src) => {
      const rel = src
        .slice(TEMPLATE_ROOT.length + 1)
        .split(sep)
        .join("/");
      if (!rel) return true;
      return !isPrivatePath(rel) && !(await lstat(src)).isSymbolicLink();
    },
  });

  await dropTemplateOnly(targetPath, title);

  if (flags["no-native"]) {
    for (const rel of NATIVE_PATHS) {
      await rm(join(targetPath, rel), { recursive: true, force: true });
    }
    const workspace = join(targetPath, "pnpm-workspace.yaml");
    const packages = await readFile(workspace, "utf8");
    await writeFile(workspace, packages.replace(/^ {2}- apps\/(apk|dap|ios)\n/gm, ""));
    console.log("Left out the desktop and mobile apps (--no-native).");
  }

  // Tauri identifiers and Android package names allow letters, digits, and dots only.
  const identifier = `app.${snake.replaceAll("_", "")}`;
  const rewritten = await rewriteTokens(targetPath, (text) =>
    text
      .replaceAll("app.rustinit", identifier)
      .replaceAll("@rustinit/", `${scope}/`)
      .replaceAll("RustInit", title)
      .replaceAll("rustinit-", `${slug}-`)
      .replaceAll("rustinit_", `${snake}_`)
      .replaceAll("rustinit", snake)
  );
  console.log(`Rewrote tokens in ${rewritten} file(s).`);

  // New crate names change the order of `use` lines, so rustfmt sorts them again.
  const manifests = ["Cargo.toml", "packages/native/Cargo.toml"].filter((manifest) =>
    existsSync(join(targetPath, manifest))
  );
  for (const manifest of manifests) {
    try {
      execFileSync("cargo", ["fmt", "--all", "--manifest-path", manifest], {
        cwd: targetPath,
        stdio: "ignore",
      });
    } catch {
      console.warn(
        `Could not run cargo fmt on ${manifest}; run \`cargo fmt --all --manifest-path ${manifest}\` in the new project.`
      );
    }
  }

  if (!flags["skip-git-init"]) {
    try {
      execFileSync("git", ["init", "--initial-branch=main"], { cwd: targetPath, stdio: "ignore" });
      console.log("Initialized a new git repository.");
    } catch {
      console.warn("Could not initialize git repository (git not available?).");
    }
  }

  console.log("\nDone. Next steps:");
  console.log(`  cd ${target}`);
  console.log("  make install");
  console.log("  make setup");
  console.log("  make dev");
}

main().catch((error) => {
  console.error("Failed to create project:", error);
  process.exit(1);
});
