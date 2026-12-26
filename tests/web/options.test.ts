import { assertEquals } from "@std/assert";
import { apply, type Round } from "../../src/sim/round.ts";
import { labelOf, optionsFor } from "../../src/web/options.ts";
import { newRound } from "../sim/fixtures.ts";

const ids = (round: Round, spot: string | undefined) => optionsFor(round, spot).map((o) => o.id);

function withTower(cash: number): Round {
  const round = newRound((f) => f.round.cash = cash);
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  return round;
}

Deno.test("nothing selected offers nothing", () => {
  assertEquals(optionsFor(newRound(), undefined), []);
});

Deno.test("an empty spot offers the base towers only", () => {
  const round = newRound((f) => f.round.cash = 20);
  assertEquals(ids(round, "a"), ["build:gunslinger"]);
  const option = optionsFor(round, "a")[0]!;
  assertEquals([option.price, option.missing], [50, 30]);
  assertEquals(option.command, { kind: "build", spot: "a", tower: "gunslinger" });
});

Deno.test("each type offers what it can become, and always selling", () => {
  const round = withTower(1000);
  assertEquals(ids(round, "a"), ["train", "upgrade:pete", "upgrade:marksman", "sell"]);
  apply(round, { kind: "upgrade", spot: "a", tower: "pete" });
  assertEquals(ids(round, "a"), ["train", "upgrade:fan", "upgrade:double", "sell"]);
  apply(round, { kind: "upgrade", spot: "a", tower: "fan" });
  assertEquals(ids(round, "a"), ["train", "sell"]);
});

Deno.test("a locked upgrade is not offered (US2 of 003)", () => {
  const round = newRound((f) => f.round.cash = 1000, ["marksman"]);
  apply(round, { kind: "build", spot: "a", tower: "gunslinger" });
  assertEquals(ids(round, "a"), ["train", "upgrade:marksman", "sell"]);
});

Deno.test("every offered command is accepted if the cash is there", () => {
  for (const id of ["train", "upgrade:pete", "upgrade:marksman", "sell"]) {
    const round = withTower(1000);
    const option = optionsFor(round, "a").find((o) => o.id === id)!;
    assertEquals([option.missing, apply(round, option.command)], [0, { ok: true }]);
  }
});

Deno.test("selling costs nothing and names the refund", () => {
  const sell = optionsFor(withTower(50), "a").find((o) => o.id === "sell")!;
  assertEquals([sell.price, sell.missing, sell.description], [undefined, 0, "You get $35 back."]);
});

Deno.test("every button shows its price, and selling what comes back (FR-009 of 007)", () => {
  const round = withTower(1000);
  const labels = () => optionsFor(round, "a").map(labelOf);
  assertEquals(labels()[0], ["Level 2", "$30"]);
  assertEquals(labels().at(-1), ["Sell", "+$35"]);
  apply(round, { kind: "train", spot: "a" });
  assertEquals(labels()[0], ["Level 3", "$60"]);
  assertEquals(labels().at(-1), ["Sell", "+$56"]);
});

Deno.test("nothing is offered after the round is over", () => {
  const round = withTower(1000);
  round.phase = "lost";
  assertEquals(optionsFor(round, "a"), []);
});

Deno.test("a purchase names the interest it costs, up to the limit", () => {
  const lost = (cash: number) => {
    const round = newRound((f) => {
      f.round.cash = cash;
      f.round.interest = { share: 0.1, limit: 50 };
    });
    return optionsFor(round, "a")[0]!.interestLost;
  };
  // The gunslinger costs 50.
  assertEquals([lost(240), lost(900), lost(520), lost(5)], [5, 0, 3, 0]);
});

Deno.test("training is offered until level 3 (US1 of 007)", () => {
  const round = withTower(1000);
  const train = () => optionsFor(round, "a").find((o) => o.id === "train");
  assertEquals([train()!.name, train()!.price, train()!.stats?.range], ["Level 2", 30, 2.2]);
  apply(round, train()!.command);
  assertEquals([train()!.name, train()!.price, train()!.stats?.range], ["Level 3", 60, 2.5]);
  apply(round, train()!.command);
  assertEquals(train(), undefined);
});

Deno.test("a change of type warns that the training is lost (Edge Cases of 007)", () => {
  const round = withTower(1000);
  const pete = () => optionsFor(round, "a").find((o) => o.id === "upgrade:pete")!;
  assertEquals(pete().losesLevel, false);
  apply(round, { kind: "train", spot: "a" });
  assertEquals([pete().losesLevel, pete().stats?.range], [true, 2]);
});
