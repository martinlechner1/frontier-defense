import { assertAlmostEquals, assertEquals } from "@std/assert";
import { zoomFor } from "../../src/web/zoom.ts";

const phone = { layoutWidth: 360, screenWidth: 360, isTouch: true };

Deno.test("normal pages are not enlarged", () => {
  assertEquals(zoomFor(phone), 1);
  assertEquals(zoomFor({ ...phone, layoutWidth: 800, screenWidth: 800 }), 1);
  // A split screen is narrower than the whole one.
  assertEquals(zoomFor({ ...phone, layoutWidth: 400, screenWidth: 800 }), 1);
});

Deno.test("a phone that shows the desktop site gets its normal size back", () => {
  assertAlmostEquals(zoomFor({ ...phone, layoutWidth: 980 }), 980 / 360);
  assertAlmostEquals(zoomFor({ ...phone, layoutWidth: 980, screenWidth: 800 }), 980 / 800);
});

Deno.test("a PC keeps the size that its owner chose", () => {
  assertEquals(zoomFor({ layoutWidth: 3840, screenWidth: 1920, isTouch: false }), 1);
});

Deno.test("strange numbers change nothing", () => {
  assertEquals(zoomFor({ ...phone, screenWidth: 0 }), 1);
  assertEquals(zoomFor({ ...phone, layoutWidth: 370 }), 1);
});
