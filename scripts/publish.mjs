// Publishes the package with npm (provenance) unless this exact version is already on the registry,
// then creates the git tag. Used by the Release workflow instead of `changeset publish`, which would
// call pnpm because the repository has a pnpm lockfile.
// Not meant to be run by hand: it really publishes. Use it through the Release workflow.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { name, version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

let published = true;
try {
  execSync(`npm view ${name}@${version} version`, { stdio: "pipe" });
} catch {
  published = false; // npm view exits non-zero (E404) when the version does not exist
}

if (published) {
  console.log(`${name}@${version} is already on npm: nothing to publish.`);
  process.exit(0);
}

console.log(`Publishing ${name}@${version}...`);
execSync("npm publish --provenance --access public", { stdio: "inherit" });
// Prints "New tag: <name>@<version>", which changesets/action uses to create the GitHub release.
execSync("npx changeset tag", { stdio: "inherit" });
