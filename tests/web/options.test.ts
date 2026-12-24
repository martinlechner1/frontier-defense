import { assertEquals } from "@std/assert";
import { apply, type Round } from "../../src/sim/round.ts";
import { optionsFor } from "../../src/web/options.ts";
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

Deno.test("an empty spot offers all towers", () => {
  const [option] = optionsFor(newRound((f) => f.round.cash = 20), "a");
  assertEquals([option!.id, option!.price, option!.missing], ["build:gunslinger", 50, 30]);
  assertEquals(option!.command, { kind: "build", spot: "a", tower: "gunslinger" });
});

Deno.test("each level offers what comes next, and always selling", () => {
  const round = withTower(1000);
  assertEquals(ids(round, "a"), ["upgrade", "sell"]);
  apply(round, { kind: "upgrade", spot: "a" });
  assertEquals(ids(round, "a"), ["upgrade:fan", "upgrade:marksman", "sell"]);
  apply(round, { kind: "upgrade", spot: "a", specialisation: "fan" });
  assertEquals(ids(round, "a"), ["sell"]);
});

Deno.test("every offered command is accepted if the cash is there", () => {
  for (const id of ["upgrade", "sell"]) {
    const round = withTower(1000);
    const option = optionsFor(round, "a").find((o) => o.id === id)!;
    assertEquals([option.missing, apply(round, option.command)], [0, { ok: true }]);
  }
});

Deno.test("selling costs nothing and names the refund", () => {
  const sell = optionsFor(withTower(50), "a").find((o) => o.id === "sell")!;
  assertEquals([sell.price, sell.missing, sell.description], [undefined, 0, "You get $35 back."]);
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
