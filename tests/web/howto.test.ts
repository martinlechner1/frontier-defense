import { assert, assertEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { howToPlay } from "../../src/web/howto.ts";
import { contentFrom } from "../sim/fixtures.ts";

Deno.test("a new player learns the game on a few short pages (FR-030 of 008)", () => {
  const pages = howToPlay(contentFrom(files));
  assert(pages.length <= 4);
  for (const { title, text } of pages) assert(text.length <= 190, `${title}: ${text.length}`);
});

Deno.test("the explanation uses the numbers of the game data (FR-030 of 008)", () => {
  const content = contentFrom(files);
  const run = { ...content.run, vault: 1234, interest: { share: 0.25, limit: 77 } };
  const text = howToPlay({ ...content, run }).map((page) => page.text).join(" ");
  assertEquals(["$1,234", "25%", "$77", "stop 15"].filter((part) => !text.includes(part)), []);
});
