import { assertEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { validateContent } from "../../src/sim/content.ts";

Deno.test("the shipped game data is valid", () => {
  const result = validateContent(files);
  assertEquals("errors" in result ? result.errors : [], []);
});

Deno.test("a round has 10 waves (FR-002)", () => {
  assertEquals((files.waves as unknown[]).length, 10);
});
