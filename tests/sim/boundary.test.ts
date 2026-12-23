import { assert, assertEquals } from "@std/assert";

const forbidden =
  /web\/|\bMath\.random\b|\bDate\b|\bperformance\b|\bdocument\b|\bwindow\b|\bnavigator\b/;

function code(text: string): string {
  return text.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/\/\/.*$/gm, "");
}

Deno.test("the simulation uses no web layer, clock, randomness or browser", () => {
  const folder = new URL("../../src/sim/", import.meta.url);
  const files = [...Deno.readDirSync(folder)].map((entry) => entry.name);
  assert(files.length > 0);
  for (const file of files) {
    const match = code(Deno.readTextFileSync(new URL(file, folder))).match(forbidden);
    assertEquals(match, null, `${file} uses "${match?.[0]}"`);
  }
});
