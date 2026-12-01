// Release step run by .github/workflows/release.yml (not by hand: it really publishes).
//
// It is idempotent, so a failed or repeated run repairs whatever is missing:
//   1. publishes to npm with provenance, unless this version is already on the registry;
//   2. creates and pushes the git tag v<version> on the commit that introduced the version;
//   3. creates the GitHub release, with the notes of that version taken from CHANGELOG.md.
//
// It calls npm directly because `changeset publish` would use pnpm (the repo has a pnpm lockfile),
// and it creates the tag and release itself instead of relying on changesets/action to detect them.
//
// Dry run (prints what it would do, writes nothing): GRANTLY_DRY_RUN=1 node scripts/publish.mjs
import { execFileSync, execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { name, version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const tag = `v${version}`;
const dry = process.env.GRANTLY_DRY_RUN === "1";

const read = (file, args) => execFileSync(file, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const ok = (fn) => {
  try {
    fn();
    return true;
  } catch {
    return false;
  }
};
const act = (file, args) => {
  console.log(`$ ${file} ${args.join(" ")}`);
  if (!dry) execFileSync(file, args, { stdio: "inherit" });
};

// 1. npm ---------------------------------------------------------------------------------------
const onNpm = ok(() => execSync(`npm view ${name}@${version} version`, { stdio: "pipe" }));
if (onNpm) console.log(`${name}@${version} is already on npm.`);
else {
  console.log(`Publishing ${name}@${version}...`);
  if (dry) console.log("$ npm publish --provenance --access public");
  else execSync("npm publish --provenance --access public", { stdio: "inherit" });
}

// 2. git tag -----------------------------------------------------------------------------------
if (read("git", ["ls-remote", "--tags", "origin", tag])) console.log(`Tag ${tag} already exists on origin.`);
else {
  // The commit where "version" first became this value (needs a full clone: fetch-depth 0).
  const first = read("git", ["log", "--reverse", "--format=%H", `-S"version": "${version}"`, "--", "package.json"]).split("\n")[0];
  const commit = first || read("git", ["rev-parse", "HEAD"]);
  act("git", ["tag", tag, commit]);
  act("git", ["push", "origin", tag]);
}

// 3. GitHub release ----------------------------------------------------------------------------
const hasRelease = ok(() => read("gh", ["release", "view", tag]));
if (hasRelease) console.log(`GitHub release ${tag} already exists.`);
else {
  const changelog = existsSync("CHANGELOG.md") ? readFileSync("CHANGELOG.md", "utf8") : "";
  const section = changelog.split(/^## /m).find((s) => s.startsWith(`${version}\n`));
  const notes = section ? section.slice(version.length).trim() : `Release ${tag}`;
  const file = join(mkdtempSync(join(tmpdir(), "grantly-")), "notes.md");
  writeFileSync(file, notes + "\n");
  act("gh", ["release", "create", tag, "--title", tag, "--notes-file", file, "--verify-tag"]);
}
