import { assert, assertEquals } from "@std/assert";
import { validateContent } from "../../src/sim/content.ts";
import { type BattleFiles as Files, gameFiles, rawFiles } from "./fixtures.ts";

function errorsAfter(change: (files: Files) => void): string[] {
  const files = rawFiles();
  change(files);
  return errorsIn(gameFiles(files));
}

function errorsIn(files: ReturnType<typeof gameFiles>): string[] {
  const result = validateContent(files);
  return "errors" in result ? result.errors : [];
}

/** For the values that belong to the whole run and not to a single battle. */
function errorsInRun(change: (files: ReturnType<typeof gameFiles>) => void): string[] {
  const files = gameFiles(rawFiles());
  change(files);
  return errorsIn(files);
}

/** Lets tests set values of the wrong type. */
// deno-lint-ignore no-explicit-any
const loose = (value: unknown) => value as any;

Deno.test("valid files give the content", () => {
  const result = validateContent(gameFiles(rawFiles()));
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
    f.round.vault = -1;
  });
  assertEquals(errors.length, 3);
});

Deno.test("files with the wrong overall shape are reported", () => {
  assertEquals(errorsAfter((f) => loose(f).towers = {}), ["data/towers.json: must be a list"]);
  assertEquals(errorsInRun((f) => loose(f).run = []), ["data/run.json: must be an object"]);
});

const cases: [string, (f: Files) => void, string][] = [
  ["missing field", (f) => delete loose(f.towers[0]).price, 'entry 1 ("gunslinger"): "price" is'],
  ["unknown field", (f) => loose(f.towers[0]).rnage = 1, 'unknown field "rnage"'],
  ["wrong type", (f) => loose(f.towers[0]).range = "2", '"range" must be a number, but is "2"'],
  ["infinite number", (f) => f.towers[0]!.range = Infinity, '"range" must be a number'],
  [
    "duplicate tower",
    (f) => f.towers.push({ ...f.towers[0]!.upgrades![1]!, id: "gunslinger" }),
    'the id "gunslinger" is used twice',
  ],
  ["duplicate bandit", (f) => f.bandits.push(f.bandits[0]!), 'the id "bandit" is used twice'],
  ["duplicate spot", (f) => f.map.spots[1]!.id = "a", 'the id "a" is used twice'],
  ["training", (f) => f.towers[0]!.training = [30], '"training" must be two whole numbers greater'],
  [
    "free training",
    (f) => f.towers[0]!.upgrades![0]!.training = [0, 5],
    '"training" must be two whole numbers greater than 0',
  ],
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
  [
    "no waves",
    (f) => f.waves = [],
    'gangs.json, entry 1 ("gang"), waves: must have at least 1 entry',
  ],
  [
    "empty wave",
    (f) => f.waves[1] = [],
    'gangs.json, entry 1 ("gang"), waves, wave 2: must have at least 1',
  ],
  [
    "unknown bandit",
    (f) => f.waves[0]![0]!.bandit = "ghost",
    'entry 1 ("gang"), waves, wave 1, group 1: the bandit "ghost" does not exist',
  ],
  ["count", (f) => f.waves[0]![0]!.count = 0, '"count" must be a whole number greater than 0'],
  ["interval", (f) => f.waves[0]![0]!.interval = 0, '"interval" must be greater than 0'],
  ["delay", (f) => f.waves[0]![0]!.delay = -1, '"delay" must be at least 0'],
  ["short trail", (f) => f.map.trail = [[0, 0]], '"trail" must have at least 2 points'],
  [
    "bad point",
    (f) => f.map.trail[1] = [1],
    'maps.json, entry 1 ("plain"), trail point 2: must be two numbers',
  ],
  ["equal points", (f) => f.map.trail[1] = [0, 2], "trail point 2: is the same as the one before"],
  [
    "second trail of another length",
    (f) => Object.assign(f.map, { secondTrail: [[0, 5], [10, 2]] }),
    '"secondTrail" must be as long as "trail"',
  ],
  [
    "second trail to another end",
    (f) => Object.assign(f.map, { secondTrail: [[0, 5], [10, 5]] }),
    '"secondTrail" must end where "trail" ends',
  ],
  ["spot outside", (f) => f.map.spots[0]!.x = 17, 'spot 1 ("a"): lies outside the map'],
  ["spots too close", (f) => f.map.spots[1]!.x = 6, 'spot 2 ("b"): is less than 1.5 away from "a"'],
  [
    "no upgrades in the list",
    (f) => f.towers[0]!.upgrades = [],
    'data/towers.json, entry 1 ("gunslinger"), upgrades: must have at least 1 entry',
  ],
  [
    "upgrade price",
    (f) => f.towers[0]!.upgrades![1]!.price = 0,
    'entry 1 ("gunslinger"), upgrades, entry 2 ("marksman"): "price" must be a whole number',
  ],
  [
    "effect of a late upgrade",
    (f) => f.towers[0]!.upgrades![0]!.upgrades![0]!.effect = { kind: "ice" },
    'upgrades, entry 1 ("pete"), upgrades, entry 1 ("fan"), effect: "kind" must be one of',
  ],
  [
    "upgrade look",
    (f) => f.towers[0]!.upgrades![0]!.look.color = "red",
    'entry 1 ("pete"), look: "color" must be a colour',
  ],
  [
    "same id in different branches",
    (f) => f.towers[0]!.upgrades![1]!.id = "fan",
    'the id "fan" is used twice',
  ],
  ["cone", (f) => f.towers[0]!.effect.cone = 400, '"cone" must be greater than 0 and at most 360'],
  ["targets", (f) => f.towers[0]!.effect.targets = 0, '"targets" must be a whole number greater'],
  [
    "fire",
    (f) =>
      f.towers[0]!.effect = {
        kind: "blast",
        amount: 1,
        radius: 1,
        fire: { amount: 1, interval: 0, duration: 1 },
      },
    'effect, fire: "interval" must be greater than 0',
  ],
  [
    "ignored armour",
    (f) => f.towers[0]!.effect = { kind: "blast", amount: 1, radius: 1, ignoresArmour: 1 },
    '"ignoresArmour" must be true',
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
  ["no interest", (f) => delete loose(f.round).interest, '"interest" must be an object'],
  [
    "interest share",
    (f) => f.round.interest.share = 0,
    'interest: "share" must be between 0 and 1',
  ],
  ["interest limit", (f) => f.round.interest.limit = 0.5, 'interest: "limit" must be a whole'],
  [
    "interest worth selling for",
    (f) => f.round.interest.share = 0.3,
    '"share" with all bonuses must be less than the share lost when selling (0.3)',
  ],
  ["refund share", (f) => f.round.refundShare = 1, '"refundShare" must be between 0 and 1'],
];

const wanted = (f: ReturnType<typeof gameFiles>, groups: { bandit: string }[]) =>
  Object.assign(f.gangs[0]!, {
    wanted: groups.map((group) => ({ count: 1, interval: 1, delay: 0, ...group })),
  });
const runCases: [string, (f: ReturnType<typeof gameFiles>) => void, string][] = [
  ["map name", (f) => f.maps[0]!.name = "", 'maps.json, entry 1 ("plain"): "name" must be a text'],
  ["map colour", (f) => f.maps[0]!.look.ground = "red", 'look: "ground" must be a colour'],
  ["scenery", (f) => f.maps[0]!.look.scenery = "sea", 'look: "scenery" must be one of'],
  ["cash of a stop", (f) => f.run.stops[2]!.cash = 0, 'run.json, stop 3: "cash" must be a whole'],
  ["strength", (f) => f.run.stops[5]!.strength = 0, 'stop 6: "strength" must be greater than 0'],
  ["health", (f) => f.run.stops[1]!.health = 0, 'stop 2: "health" must be greater than 0'],
  ["bounty loss", (f) => f.run.stops[1]!.bountyLoss = 1, 'stop 2: "bountyLoss" must be at least 0'],
  [
    "miniboss that does not exist",
    (f) => f.run.minibosses = [{ wave: 5, bandit: "nobody" }],
    'miniboss 1: the bandit "nobody" does not exist',
  ],
  [
    "miniboss who is no boss",
    (f) => f.run.minibosses = [{ wave: 5, bandit: "bandit" }],
    'miniboss 1: the bandit "bandit" must be a boss',
  ],
  [
    "wave of a miniboss",
    (f) => {
      loose(f).bandits[0].boss = true;
      f.run.minibosses = [{ wave: 0, bandit: "bandit" }];
    },
    'miniboss 1: "wave" must be a whole number',
  ],
  ["boss health", (f) => f.run.stops[1]!.bossHealth = 0, 'stop 2: "bossHealth" must be greater'],
  ["wanted group", (f) => wanted(f, [{ bandit: "ghost" }]), '"ghost" does not exist'],
  [
    "wanted without a boss",
    (f) => wanted(f, [{ bandit: "bandit" }]),
    'gangs.json, entry 1 ("gang"), wanted: must have exactly one boss',
  ],
  ["number of stops", (f) => f.run.stops.pop(), "must have exactly 15 stops"],
  ["price in town", (f) => f.run.prices.second = 0, 'prices: "second" must be a whole number'],
  ["gold of a camp", (f) => f.run.gold.camp = 0, 'gold: "camp" must be a whole number'],
  ["pay", (f) => f.run.nuggets.clean = -1, 'nuggets: "clean" must be a whole number'],
  ["price of a doctor", (f) => f.run.prices.doctor = 0, 'prices: "doctor" must be a whole number'],
  ["frequency", (f) => f.run.frequency.town = -1, 'frequency: "town" must be at least 0'],
  ["buff", (f) => f.run.buffs[0]!.power = 0, 'buff 1 ("power"): "power" must be greater than 0'],
  [
    "buff without effect",
    (f) => delete f.run.buffs[0]!.power,
    'buff 1 ("power"): must have exactly one of "power", "range" and "cooldown"',
  ],
  ["ambush", (f) => f.run.ambush = 1, '"ambush" must be between 0 and 1'],
  ["event name", (f) => f.events[0]!.name = "", 'events.json, entry 1 ("cards"): "name" must be'],
  [
    "event with one choice",
    (f) => f.events[0]!.choices.splice(0, 4),
    'events.json, entry 1 ("cards"): must have at least 2 choices',
  ],
  [
    "event that always costs something",
    (f) => f.events[0]!.choices.splice(2),
    'events.json, entry 1 ("cards"): must have a choice without a cost',
  ],
  [
    "event gains",
    (f) => f.events[0]!.choices[1]!.gains = "luck",
    'choice 2: "gains" must be one of',
  ],
  [
    "bet",
    (f) => f.events[0]!.choices[0]!.bet!.chance = 2,
    'choice 1, bet: "chance" must be between',
  ],
  [
    "finale",
    (f) => f.run.finale.skirmish = [1],
    'finale: "skirmish" must be two numbers of at least 0',
  ],
  [
    "stars",
    (f) => f.run.stars.two = -1,
    'stars: "two" must be a whole number of at least 0',
  ],
  [
    "wave growth",
    (f) => f.run.waveGrowth = -1,
    '"waveGrowth" must be at least 0',
  ],
  [
    "skirmish strength",
    (f) => f.run.skirmishStrength = 0,
    '"skirmishStrength" must be greater than 0',
  ],
  ["wanted strength", (f) => f.run.wantedStrength = 0, '"wantedStrength" must be greater than 0'],
  [
    "numbers of waves",
    (f) => f.run.waves.skirmish = [2, 1],
    'waves: "skirmish" must be the smallest and the largest number of waves',
  ],
  [
    "too few waves in a gang",
    (f) => f.run.waves.hideout = 3,
    'gangs.json, entry 1 ("gang"): must have at least 3 waves',
  ],
  [
    "gang without a stop",
    (f) => f.gangs[0]!.from = 16,
    '"from" must be a whole number from 1 to 15',
  ],
  [
    "stop without a gang",
    (f) => f.gangs[0]!.to = 14,
    "data/gangs.json: there is no gang for stop 15",
  ],
  [
    "nuggets instead",
    (f) => f.run.nuggets.instead = 0,
    'nuggets: "instead" must be a whole number',
  ],
  ["bonus twice", (f) => f.run.bonuses[1]!.id = "purse", 'the id "purse" is used twice'],
  [
    "bonus without effect",
    (f) => delete loose(f.run.bonuses[0]).cash,
    'bonus 1 ("purse"): must have "cash", "interest" or "limit"',
  ],
  [
    "bonuses that make selling pay off",
    (f) => f.run.bonuses[1]!.interest = 0.3,
    '"share" with all bonuses must be less than the share lost when selling (0.3)',
  ],
];

for (const [name, change, expected] of runCases) {
  Deno.test(`rejected: ${name}`, () => {
    const errors = errorsInRun(change);
    assertEquals(errors.length, 1, errors.join("\n"));
    assert(errors[0]!.includes(expected), `${errors[0]}\ndoes not include\n${expected}`);
  });
}

for (const [name, change, expected] of cases) {
  Deno.test(`rejected: ${name}`, () => {
    const errors = errorsAfter(change);
    assertEquals(errors.length, 1, errors.join("\n"));
    assert(errors[0]!.includes(expected), `${errors[0]}\ndoes not include\n${expected}`);
  });
}
