import { assertEquals } from "@std/assert";
import { createMeter } from "../../src/web/meter.ts";

/** Adds this many frames at 60 frames per second and returns the time of the last one. */
function addFrames(meter: ReturnType<typeof createMeter>, count: number, from = 0): number {
  for (let i = 1; i <= count; i++) meter.add(from + i * 1000 / 60);
  return from + count * 1000 / 60;
}

Deno.test("nothing is measured before the second frame", () => {
  const meter = createMeter();
  assertEquals([meter.rate, meter.slowest, meter.frames], [0, 0, 0]);
  meter.add(123_456);
  assertEquals([meter.rate, meter.elapsed, meter.frames], [0, 0, 0]);
});

Deno.test("steady frames give their rate and duration", () => {
  const meter = createMeter();
  meter.add(0);
  addFrames(meter, 600);
  assertEquals([Math.round(meter.rate), Math.round(meter.slowest)], [60, 17]);
  assertEquals([Math.round(meter.elapsed), meter.interruptions], [10_000, 0]);
});

Deno.test("the time in the background does not count as a frame, but is reported", () => {
  const meter = createMeter();
  meter.add(0);
  const left = addFrames(meter, 300);
  const back = left + 10 * 60_000;
  meter.add(back);
  addFrames(meter, 300, back);
  assertEquals([Math.round(meter.rate), Math.round(meter.slowest)], [60, 17]);
  assertEquals([Math.round(meter.elapsed), meter.interruptions], [10_000, 1]);
});

Deno.test("a slow frame of half a second still counts", () => {
  const meter = createMeter();
  meter.add(0);
  meter.add(500);
  assertEquals([meter.rate, meter.slowest, meter.interruptions], [2, 500, 0]);
});
