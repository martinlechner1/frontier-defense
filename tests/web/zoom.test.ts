import { assertAlmostEquals, assertEquals } from "@std/assert";
import { zoomFor } from "../../src/web/zoom.ts";

const phone = { layout: [360, 664], screen: [360, 800], isTouch: true } as const;

Deno.test("normal pages are not enlarged", () => {
  assertEquals(zoomFor(phone), 1);
  assertEquals(zoomFor({ ...phone, layout: [800, 304], screen: [800, 360] }), 1);
  // A split screen is narrower than the whole one.
  assertEquals(zoomFor({ ...phone, layout: [400, 304], screen: [800, 360] }), 1);
});

Deno.test("turning the phone changes nothing, even if the screen still counts as upright", () => {
  // iPhones never swap the sides of the screen, and other phones may do it only after the page has turned.
  assertEquals(zoomFor({ ...phone, layout: [800, 304] }), 1);
  assertEquals(zoomFor({ ...phone, layout: [360, 664], screen: [800, 360] }), 1);
  assertAlmostEquals(zoomFor({ ...phone, layout: [980, 390] }), 980 / 800);
});

Deno.test("a phone that shows the desktop site gets its normal size back", () => {
  assertAlmostEquals(zoomFor({ ...phone, layout: [980, 1808] }), 980 / 360);
  assertAlmostEquals(zoomFor({ ...phone, layout: [980, 390], screen: [800, 360] }), 980 / 800);
});

Deno.test("a PC keeps the size that its owner chose", () => {
  assertEquals(zoomFor({ layout: [3840, 2000], screen: [1920, 1080], isTouch: false }), 1);
});

Deno.test("strange numbers change nothing", () => {
  assertEquals(zoomFor({ ...phone, screen: [0, 0] }), 1);
  assertEquals(zoomFor({ ...phone, layout: [370, 664] }), 1);
});
