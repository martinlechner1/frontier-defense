import { assertEquals } from "@std/assert";
import { files } from "../../src/data.ts";
import { createRun, reachable, travel } from "../../src/sim/run.ts";
import { isNewPlayer, readRun, rememberPlayer, writeRun } from "../../src/web/save.ts";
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

Deno.test("a run from before the numbers at its end goes on (FR-032 of 008)", () => {
  const { tally, ...old } = createRun(content, 7);
  const storage = memory(JSON.stringify(old));
  assertEquals(readRun(storage, content), { run: { ...old, tally } });
});

Deno.test("the explanation comes once, and never for somebody who has played (FR-030 of 008)", () => {
  const entries = new Map<string, string>();
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, text: string) => void entries.set(key, text),
    removeItem: (key: string) => void entries.delete(key),
  };
  assertEquals(isNewPlayer(storage), true);
  const run = createRun(content, 7);
  writeRun(storage, run);
  // The first run is saved at once, before anybody has read anything.
  assertEquals(isNewPlayer(storage), true);
  rememberPlayer(storage);
  assertEquals(isNewPlayer(storage), false);
  run.phase = "lost";
  writeRun(storage, run);
  assertEquals([isNewPlayer(storage), readRun(storage, content)], [false, {}]);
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
  rememberPlayer(storage);
  // Otherwise the explanation would come back with every visit.
  assertEquals(isNewPlayer(storage), false);
});
