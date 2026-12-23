/**
 * Builds the finished game into dist/. Errors in the game data stop the build. With --dev they do
 * not, so that the game itself shows them.
 */

import { validateContent } from "../src/sim/content.ts";

function fail(message: string): never {
  console.error(message);
  Deno.exit(1);
}

for (const { name } of Deno.readDirSync("data")) {
  try {
    JSON.parse(Deno.readTextFileSync(`data/${name}`));
  } catch (error) {
    fail(`data/${name}: is not valid JSON. ${(error as Error).message}`);
  }
}

// Loaded only now, because an import of broken JSON would not name the file.
const { files } = await import("../src/data.ts");
const result = validateContent(files);
if ("errors" in result) {
  const message = result.errors.join("\n");
  if (Deno.args.includes("--dev")) console.error(message);
  else fail(message);
}

await Deno.remove("dist", { recursive: true }).catch(() => {});
const { success } = await new Deno.Command("deno", {
  args: [
    "bundle",
    "--quiet",
    "--platform=browser",
    "--minify",
    "--outdir=dist",
    "src/web/index.html",
  ],
}).output();
if (!success) fail("Bundling failed. Run `deno task check` to see why.");
await Deno.copyFile("src/web/style.css", "dist/style.css");
