import { assertEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { createRun, reachable, travel } from "../../src/sim/run.ts";
import { readRun, writeRun } from "../../src/web/save.ts";
import { contentFrom } from "../sim/fixtures.ts";

const content = contentFrom(files);

/** Behaves like localStorage. */
function memory(text?: string) {
  let value = text ?? null;
  return {
    getItem: () => value,
    setItem: (_: string, text: string) => void (value = text),
    removeItem: () => void (value = null),
  };
}

Deno.test("a run continues as it was, on the overworld and in a battle (FR-013)", () => {
  const storage = memory();
  const run = createRun(content, 7);
  run.vault = 640;
  run.unlocked = ["marksman"];
  writeRun(storage, run);
  assertEquals(readRun(storage, content), { run });
  travel(run, reachable(run)[0]!.id);
  writeRun(storage, run);
  assertEquals(readRun(storage, content), { run });
});

Deno.test("nothing remains of a run that has ended (FR-014)", () => {
  for (const phase of ["won", "lost"] as const) {
    const storage = memory();
    const run = createRun(content, 7);
    writeRun(storage, run);
    run.phase = phase;
    writeRun(storage, run);
    assertEquals([storage.getItem(), readRun(storage, content)], [null, {}]);
  }
});

Deno.test("a saved run that no longer fits the game is reported and removed", () => {
  const broken = (change: (run: ReturnType<typeof createRun>) => void) => {
    const run = createRun(content, 7);
    change(run);
    return JSON.stringify(run);
  };
  const texts = [
    "no json",
    "null",
    "{}",
    broken((run) => run.unlocked = ["cannon"]),
    broken((run) => run.bonuses = ["ghost"]),
    broken((run) => run.vault = -5),
    broken((run) => run.buffs = [{ tower: "cannon", buff: "calibre" }]),
    broken((run) => run.buffs = [{ tower: "marksman", buff: "ghost" }]),
    broken((run) => run.path = [99]),
    broken((run) => run.stops[0]!.battle!.gang = "ghosts"),
    broken((run) => run.stops[0]!.battle!.map = "moon"),
    broken((run) => (run.stops[0]!.battle as { waves: number }).waves = 3),
    broken((run) => run.stops[0]!.offers[0] = { kind: "line", towers: ["cannon"] }),
    broken((run) => run.stops.pop()),
    // From before the branching overworld.
    broken((run) => Object.assign(run, { bought: undefined })),
    broken((run) => Object.assign(run.stops.find((stop) => stop.event)!, { event: "ghosts" })),
  ];
  for (const text of texts) {
    const storage = memory(text);
    assertEquals(
      [readRun(storage, content), storage.getItem()],
      [{ isOutdated: true }, null],
      text,
    );
  }
});

Deno.test("a browser that refuses to store anything does not stop the game", () => {
  const refuse = () => {
    throw new Error("storage is disabled");
  };
  const storage = { getItem: refuse, setItem: refuse, removeItem: refuse };
  writeRun(storage, createRun(content, 7));
  assertEquals(readRun(storage, content), {});
});
