import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("the generator copies tracked files and skips untracked files, secrets, and symlinks", async () => {
  const temp = await mkdtemp(join(tmpdir(), "rustinit-generator-"));
  try {
    const source = join(temp, "source");
    const target = join(temp, "result");
    const script = "scripts/create-project.mjs";
    await mkdir(join(source, "scripts"), { recursive: true });
    await copyFile(join(import.meta.dirname, "create-project.mjs"), join(source, script));
    const fixture = [
      "README.md",
      "CLAUDE.md",
      "tracked.txt",
      ".env",
      ".env.example",
      "pnpm-workspace.yaml",
    ];
    for (const file of fixture) {
      await writeFile(join(source, file), "fixture\n");
    }
    await writeFile(join(source, "local.csv"), "untracked\n");
    await symlink("local.csv", join(source, "linked.txt"));
    execFileSync("git", ["init", "--quiet"], { cwd: source });
    execFileSync("git", ["add", "--", script, ...fixture, "linked.txt"], { cwd: source });
    execFileSync(
      process.execPath,
      [script, target, "--name", "sample", "--no-native", "--skip-git-init"],
      {
        cwd: source,
        stdio: "pipe",
      }
    );
    for (const file of ["tracked.txt", ".env.example"]) {
      assert.equal(await readFile(join(target, file), "utf8"), "fixture\n");
    }
    for (const file of ["local.csv", "linked.txt", ".env"]) {
      await assert.rejects(readFile(join(target, file)), { code: "ENOENT" });
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
