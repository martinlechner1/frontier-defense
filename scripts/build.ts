/**
 * Builds the finished game into dist/, or into another folder. Errors in the game data stop the build. With
 * --dev they do not, so that the game itself shows them.
 */

import { validateContent } from "../src/sim/content.ts";

const dist = Deno.args.find((arg) => !arg.startsWith("--")) ?? "dist";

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

await Deno.remove(dist, { recursive: true }).catch(() => {});
const { success } = await new Deno.Command("deno", {
  args: [
    "bundle",
    "--quiet",
    "--platform=browser",
    "--minify",
    `--outdir=${dist}`,
    "src/web/index.html",
  ],
}).output();
if (!success) fail("Bundling failed. Run `deno task check` to see why.");
await Deno.copyFile("src/web/style.css", `${dist}/style.css`);
await Deno.copyFile("src/web/static/manifest.webmanifest", `${dist}/manifest.webmanifest`);
await Deno.mkdir(`${dist}/icons`);
for (const { name } of Deno.readDirSync("src/web/static/icons")) {
  await Deno.copyFile(`src/web/static/icons/${name}`, `${dist}/icons/${name}`);
}
// While developing, stored files would hide the latest changes.
if (!Deno.args.includes("--dev")) await addServiceWorker();

/** Lets the finished game store all of its files, so that it works offline. */
async function addServiceWorker() {
  const page = await Deno.readTextFile(`${dist}/index.html`);
  const script = '<script>navigator.serviceWorker?.register("sw.js");</script>';
  // Browsers may reuse a style sheet for some minutes, so every version needs an address of its own.
  const style = "style.css";
  if (!page.includes(`"${style}"`)) fail("The page has no style sheet.");
  const version = (await hashOf(await Deno.readFile(`${dist}/${style}`))).slice(0, 8);
  await Deno.writeTextFile(
    `${dist}/index.html`,
    page.replace(`"${style}"`, `"${style}?${version}"`).replace("</body>", `${script}</body>`),
  );

  const names = (folder: string): string[] =>
    [...Deno.readDirSync(`${dist}/${folder}`)].flatMap(({ name, isDirectory }) =>
      isDirectory ? names(`${folder}${name}/`) : [folder + name]
    ).sort();
  const files = names("");
  const contents = files.map((name) => Deno.readFileSync(`${dist}/${name}`));
  const template = await Deno.readTextFile("src/web/static/sw.js");
  const all = await new Blob([files.join(), ...contents, template]).arrayBuffer();
  const worker = template
    .replace('"VERSION"', JSON.stringify((await hashOf(all)).slice(0, 12)))
    .replace('["FILES"]', JSON.stringify(["./", ...files.filter((name) => name !== "index.html")]));
  await Deno.writeTextFile(`${dist}/sw.js`, worker);
}

async function hashOf(data: BufferSource): Promise<string> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data)).toHex();
}
