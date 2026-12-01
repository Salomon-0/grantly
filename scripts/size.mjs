import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const LIMIT = 5 * 1024;
const bytes = gzipSync(readFileSync(new URL("../dist/index.js", import.meta.url))).length;
console.log(`core (dist/index.js): ${bytes} B gzip (limit ${LIMIT} B)`);
if (bytes >= LIMIT) {
  console.error("Core exceeds the 5 KB gzip budget");
  process.exit(1);
}
