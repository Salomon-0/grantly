// Release step run by .github/workflows/release.yml (not by hand: it really publishes).
//
// It is idempotent, so a failed or repeated run repairs whatever is missing:
//   1. publishes to npm with provenance, unless this version is already on the registry;
//   2. creates the GitHub release v<version>, with the notes of that version taken from CHANGELOG.md.
//      The release API creates the git tag server-side, on the commit being released (HEAD).
//
// It calls npm directly because `changeset publish` would use pnpm (the repo has a pnpm lockfile).
// The tag is NOT pushed with `git push`: GitHub refuses that for the workflow token whenever the
// history contains workflow files ("refusing to allow a GitHub App to create or update workflow ...").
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

// 2. GitHub release (creates the tag v<version> on HEAD) ----------------------------------------
if (ok(() => read("gh", ["release", "view", tag]))) console.log(`GitHub release ${tag} already exists.`);
else {
  // Tag the commit being released: the one this workflow checked out. GitHub refuses to create a tag
  // from the workflow token when the target commit's workflow files differ from the default branch's,
  // which is what happens when tagging an older commit.
  const commit = read("git", ["rev-parse", "HEAD"]);

  const changelog = existsSync("CHANGELOG.md") ? readFileSync("CHANGELOG.md", "utf8") : "";
  const section = changelog.split(/^## /m).find((s) => s.startsWith(`${version}\n`));
  const notes = section ? section.slice(version.length).trim() : `Release ${tag}`;
  const file = join(mkdtempSync(join(tmpdir(), "grantly-")), "notes.md");
  writeFileSync(file, `${notes}\n`);

  // --target is ignored if the tag already exists.
  act("gh", ["release", "create", tag, "--target", commit, "--title", tag, "--notes-file", file]);
}
