import { assert, assertEquals } from "@std/assert";
import { validateContent } from "../../src/sim/content.ts";
import { rawFiles } from "./fixtures.ts";

type Files = ReturnType<typeof rawFiles>;

function errorsAfter(change: (files: Files) => void): string[] {
  const files = rawFiles();
  change(files);
  const result = validateContent(files);
  return "errors" in result ? result.errors : [];
}

/** Lets tests set values of the wrong type. */
// deno-lint-ignore no-explicit-any
const loose = (value: unknown) => value as any;

Deno.test("valid files give the content", () => {
  const result = validateContent(rawFiles());
  assert("content" in result);
  assertEquals(result.content.towers[0]!.id, "gunslinger");
});

Deno.test("an error names the file, the entry, the field and the value", () => {
  assertEquals(errorsAfter((f) => f.towers[0]!.range = -3), [
    'data/towers.json, entry 1 ("gunslinger"): "range" must be greater than 0, but is -3',
  ]);
});

Deno.test("all errors are reported at once", () => {
  const errors = errorsAfter((f) => {
    f.towers[0]!.range = 0;
    f.bandits[0]!.speed = 0;
    f.round.cash = -1;
  });
  assertEquals(errors.length, 3);
});

Deno.test("files with the wrong overall shape are reported", () => {
  assertEquals(errorsAfter((f) => loose(f).towers = {}), ["data/towers.json: must be a list"]);
  assertEquals(errorsAfter((f) => loose(f).round = []), ["data/round.json: must be an object"]);
});

const cases: [string, (f: Files) => void, string][] = [
  ["missing field", (f) => delete loose(f.towers[0]).price, 'entry 1 ("gunslinger"): "price" is'],
  ["unknown field", (f) => loose(f.towers[0]).rnage = 1, 'unknown field "rnage"'],
  ["wrong type", (f) => loose(f.towers[0]).range = "2", '"range" must be a number, but is "2"'],
  ["infinite number", (f) => f.towers[0]!.range = Infinity, '"range" must be a number'],
  ["duplicate tower", (f) => f.towers.push(f.towers[0]!), 'the id "gunslinger" is used twice'],
  ["duplicate bandit", (f) => f.bandits.push(f.bandits[0]!), 'the id "bandit" is used twice'],
  ["duplicate spot", (f) => f.map.spots[1]!.id = "a", 'the id "a" is used twice'],
  ["cooldown", (f) => f.towers[0]!.cooldown = 0, '"cooldown" must be greater than 0'],
  ["negative flight", (f) => f.towers[0]!.flightTime = -1, '"flightTime" must be at least 0'],
  [
    "broken price",
    (f) => f.towers[0]!.price = 1.5,
    '"price" must be a whole number greater than 0',
  ],
  ["damage", (f) => f.towers[0]!.effect.amount = 0, '"amount" must be greater than 0'],
  ["effect kind", (f) => f.towers[0]!.effect = { kind: "ice" }, '"kind" must be one of'],
  [
    "blast radius",
    (f) => f.towers[0]!.effect = { kind: "blast", amount: 1, radius: 0 },
    '"radius"',
  ],
  [
    "slow factor",
    (f) => f.towers[0]!.effect = { kind: "slow", factor: 1, duration: 1 },
    '"factor" must be between 0 and 1',
  ],
  [
    "slow duration",
    (f) => f.towers[0]!.effect = { kind: "slow", factor: 0.5, duration: 0 },
    '"duration" must be greater than 0',
  ],
  ["sprite", (f) => f.towers[0]!.look.sprite = "bandit", '"sprite" must be one of'],
  ["color", (f) => f.towers[0]!.look.color = "red", '"color" must be a colour like #b5522b'],
  ["health", (f) => f.bandits[0]!.health = 0, '"health" must be greater than 0'],
  ["bounty", (f) => f.bandits[0]!.bounty = -1, '"bounty" must be a whole number of at least 0'],
  ["theft", (f) => f.bandits[0]!.theft = 0, '"theft" must be a whole number greater than 0'],
  ["no waves", (f) => f.waves = [], "data/waves.json: must have at least 1 entry"],
  ["empty wave", (f) => f.waves[1] = [], "data/waves.json, wave 2: must have at least 1 entry"],
  [
    "unknown bandit",
    (f) => f.waves[0]![0]!.bandit = "ghost",
    'data/waves.json, wave 1, group 1: the bandit "ghost" does not exist',
  ],
  ["count", (f) => f.waves[0]![0]!.count = 0, '"count" must be a whole number greater than 0'],
  ["interval", (f) => f.waves[0]![0]!.interval = 0, '"interval" must be greater than 0'],
  ["delay", (f) => f.waves[0]![0]!.delay = -1, '"delay" must be at least 0'],
  ["short trail", (f) => f.map.trail = [[0, 0]], '"trail" must have at least 2 points'],
  ["bad point", (f) => f.map.trail[1] = [1], "data/map.json, trail point 2: must be two numbers"],
  ["equal points", (f) => f.map.trail[1] = [0, 2], "trail point 2: is the same as the one before"],
  ["spot outside", (f) => f.map.spots[0]!.x = 17, 'spot 1 ("a"): lies outside the map'],
  ["spots too close", (f) => f.map.spots[1]!.x = 6, 'spot 2 ("b"): is less than 1.5 away from "a"'],
  ["no upgrade", (f) => delete loose(f.towers[0]).upgrade, '"upgrade" is missing'],
  [
    "upgrade price",
    (f) => f.towers[0]!.upgrade.price = 0,
    'upgrade: "price" must be a whole number',
  ],
  ["upgrade effect", (f) => f.towers[0]!.upgrade.effect = { kind: "ice" }, "upgrade, effect:"],
  ["one path", (f) => f.towers[0]!.specialisations.pop(), "must have exactly 2 specialisations"],
  [
    "equal paths",
    (f) => f.towers[0]!.specialisations[1]!.id = "fan",
    'the id "fan" is used twice',
  ],
  [
    "bounty factor",
    (f) => f.towers[0]!.effect.bountyFactor = 0.5,
    '"bountyFactor" must be a whole',
  ],
  ["healers first", (f) => loose(f.towers[0]).healersFirst = 1, '"healersFirst" must be true'],
  ["armour", (f) => loose(f.bandits[0]).armour = -1, '"armour" must be greater than 0'],
  [
    "healing",
    (f) => loose(f.bandits[0]).healing = { amount: 1, interval: 0, radius: 1 },
    'healing: "interval" must be greater than 0',
  ],
  [
    "unknown passenger",
    (f) => loose(f.bandits[0]).passengers = { bandit: "ghost", count: 1 },
    'passengers: the bandit "ghost" does not exist',
  ],
  [
    "passengers with passengers",
    (f) => loose(f.bandits[0]).passengers = { bandit: "bandit", count: 1 },
    'passengers: the bandit "bandit" has passengers itself',
  ],
  ["empty vault", (f) => f.round.vault = 0, '"vault" must be a whole number greater than 0'],
  ["no interest", (f) => delete loose(f.round).interest, '"interest" is missing'],
  [
    "interest share",
    (f) => f.round.interest.share = 0,
    'interest: "share" must be between 0 and 1',
  ],
  ["interest limit", (f) => f.round.interest.limit = 0.5, 'interest: "limit" must be a whole'],
  [
    "interest worth selling for",
    (f) => f.round.interest.share = 0.3,
    '"share" must be less than the share lost when selling (0.3)',
  ],
  ["refund share", (f) => f.round.refundShare = 1, '"refundShare" must be between 0 and 1'],
];

for (const [name, change, expected] of cases) {
  Deno.test(`rejected: ${name}`, () => {
    const errors = errorsAfter(change);
    assertEquals(errors.length, 1, errors.join("\n"));
    assert(errors[0]!.includes(expected), `${errors[0]}\ndoes not include\n${expected}`);
  });
}
