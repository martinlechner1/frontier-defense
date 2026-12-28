/** Writes the strategy report as one page with everything in it. */

import type { Content } from "../../src/sim/content.ts";
import type { Stop } from "../../src/sim/overworld.ts";
import { type Played, type Turn, upgradesOf } from "./experiments.ts";
import { type Effect, LARGE, type Tenth, verdictOf } from "./measure.ts";
import { namesOf } from "./names.ts";

type Effects = Record<string, Effect>;

export interface Example {
  title: string;
  run: Played;
  /** From how many runs each chance comes. */
  draws: number;
  turns: (Omit<Turn, "options"> & { options: { name: string; chance: number }[] })[];
}

export interface Numbers {
  date: string;
  game: string;
  changes: string[];
  player: string;
  /** Only with the new AI and unchanged values. */
  check?: {
    runs: number;
    /** Won by the new and by the current AI on the same runs. */
    ours: number;
    current: number;
    tenths: Tenth[];
    /** The version of the game that the AI was trained for. */
    game: string;
    hours: number;
  } | undefined;
  runs: number;
  minutes: number;
  gains: { all: Effects; early: Effects; late: Effects };
  rules: Effects;
  /** The same rules, played by the AI that learned separately. */
  second?: Effects | undefined;
  forks: Effects;
  towns: { early: Effects; late: Effects };
  pairs: Effects;
  played: Played[];
  examples: Example[];
}

export interface Finding {
  /** The larger, the more important. */
  weight: number;
  title: string;
  text: string;
  isGood: boolean;
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const points = (value: number) => {
  const rounded = Math.round(100 * value);
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : "±"}${Math.abs(rounded)}`;
};
const percent = (value: number) => `${Math.round(100 * value)}%`;
const about = ({ effect, high }: Effect) =>
  `${points(effect)} points (±${Math.round(100 * (high - effect))})`;
const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / (list.length || 1);

/** What is certain and large enough to think about, the most important first. */
export function findingsOf(content: Content, numbers: Numbers): Finding[] {
  const names = namesOf(content);
  const { first, second } = upgradesOf(content);
  const won = mean(numbers.played.map((run) => run.won ? 1 : 0));
  const findings: Finding[] = [];
  const add = (
    effect: Effect | undefined,
    factor: number,
    tell: (effect: Effect) => [string, string],
  ) => {
    if (!effect || verdictOf(effect) !== "stands out") return;
    const [title, text] = tell(effect);
    const weight = factor * Math.min(Math.abs(effect.low), Math.abs(effect.high));
    findings.push({ weight, title, text, isGood: effect.effect > 0 });
  };
  const compared = (ids: string[], what: string) => {
    for (const id of ids) {
      add(numbers.gains.all[`upgrade ${id} vs similar`], 2, (effect) => [
        `${names.tower(id)} is worth ${effect.effect > 0 ? "more" : "less"} than the other ${what}`,
        `${about(effect)} on the chance of winning, compared with their average.`,
      ]);
    }
  };
  compared(first.map(({ id }) => id), "first upgrades");
  compared(second.map(({ type }) => type.id), "second upgrades");
  for (const { id } of first) {
    const key = `rule without ${id}`;
    const other = numbers.second?.[key];
    const isHabit = other !== undefined && verdictOf(other) === "normal" && other.effect > -LARGE;
    add(numbers.rules[key], isHabit ? 0.3 : 1.2, ({ effect }) => {
      const left = Math.max(0, won + effect);
      const result = `${percent(left)} instead of ${percent(won)} of runs, if it never takes it.`;
      const name = names.tower(id);
      if (effect > 0) return [`The AI plays better without ${name}`, result];
      if (isHabit) {
        return [
          `This AI depends on ${name}, but the game does not`,
          `${result} For the AI before it, that changes only ${about(other)}.`,
        ];
      }
      return [
        left < won / 2 && (!other || verdictOf(other) === "stands out")
          ? `Hardly any run is won without ${name}`
          : `${name} is missed`,
        result,
      ];
    });
  }
  for (const { id } of content.run.bonuses) {
    add(numbers.gains.all[`bonus ${id} vs similar`], 1.5, (effect) => [
      `${names.bonus(id)} is ${effect.effect > 0 ? "better" : "worse"} than the other bonuses`,
      about(effect) + ".",
    ]);
  }
  for (const key of Object.keys(numbers.gains.all)) {
    const id = key.match(/^buff for (\S+) vs similar$/)?.[1];
    if (!id) continue;
    add(numbers.gains.all[key], 1.2, (effect) => [
      `Buffs are ${effect.effect > 0 ? "best" : "wasted"} on ${names.tower(id)}`,
      `${about(effect)}, compared with a buff for another tower.`,
    ]);
  }
  for (const [key, title] of Object.entries(RULES)) {
    add(numbers.rules[`rule ${key}`], 0.6, (effect) => [
      title[effect.effect > 0 ? 1 : 0]!,
      `${percent(Math.min(1, Math.max(0, won + effect.effect)))} instead of ${
        percent(won)
      } of runs are won if the AI ${title[2]}.`,
    ]);
  }
  for (const [key, effect] of Object.entries(numbers.pairs)) {
    const ids = key.match(/^pair (\S+) (\S+)$/)?.slice(1);
    if (!ids) continue;
    const [a, b] = ids.map(names.tower);
    add(effect, 1.2, (effect) => [
      effect.effect > 0 ? `${a} and ${b} work well together` : `${a} and ${b} do the same job`,
      `Both together are worth ${about(effect)} ${
        effect.effect > 0 ? "more" : "less"
      } than one by one.`.replace(/[+−](?=\d+ points)/, ""),
    ]);
  }
  return findings.sort((a, b) => b.weight - a.weight);
}

/** What it means if the rule harms, what if it helps, and how the AI plays with it. */
const RULES: Record<string, [string, string, string]> = {
  "rides anywhere": ["The route matters", "The AI chooses its route badly", "rides anywhere"],
  "takes any reward": [
    "Rewards need thought",
    "The AI chooses its rewards badly",
    "takes any reward",
  ],
  "buys anything in town": [
    "Shopping needs thought",
    "The AI shops badly",
    "buys anything in town",
  ],
  "buys nothing in town": ["Towns are needed", "Towns are not worth it", "buys nothing in town"],
  "hunts wanted gangs": [
    "Too many wanted gangs are a trap",
    "Wanted gangs pay off",
    "rides to every wanted gang it can reach",
  ],
  "avoids wanted gangs": [
    "Wanted gangs are needed",
    "Avoiding wanted gangs pays off",
    "avoids wanted gangs",
  ],
  "never trains towers": ["Training is needed", "Training is a waste", "never trains towers"],
  "gets no interest": ["Interest matters", "Interest leads to bad decisions", "gets no interest"],
  "builds at most five towers": [
    "Few strong towers are not enough",
    "Few strong towers are enough",
    "builds at most five towers",
  ],
};

/** One line with a bar from the middle, and a thin line for what it could be. */
function bar(label: string, effect: Effect | undefined, scale: number, note = ""): string {
  if (!effect) return `<div class="row"><span>${escape(label)}</span><i></i><b>?</b></div>`;
  const at = (value: number) => 50 + 50 * Math.max(-1, Math.min(1, value / scale));
  const [from, to] = [at(Math.min(0, effect.effect)), at(Math.max(0, effect.effect))];
  const [low, high] = [at(effect.low), at(effect.high)];
  const isOpen = verdictOf(effect) === "too close to tell";
  return `<div class="row${isOpen ? " open" : ""}"><span>${escape(label)}${
    note ? `<small>${escape(note)}</small>` : ""
  }</span>` +
    `<i title="${effect.pairs} comparisons"><u class="${
      effect.effect < 0 ? "bad" : ""
    }" style="left:${from.toFixed(1)}%;width:${(to - from).toFixed(1)}%"></u>` +
    `<s style="left:${low.toFixed(1)}%;width:${(high - low).toFixed(1)}%"></s></i>` +
    `<b>${isOpen ? "?" : points(effect.effect)}</b></div>`;
}

type Row = [string, Effect | undefined, string?];

/** Charts next to each other share one scale, so that their bars can be compared. */
function charts(...lists: Row[][]): string[] {
  const all = lists.flat().flatMap(([, effect]) => effect ? [Math.abs(effect.effect) * 1.25] : []);
  const scale = Math.max(0.1, ...all);
  return lists.map((rows) =>
    rows.flatMap(([label, effect, note]) => effect ? [{ label, effect, note }] : [])
      .map((row) => ({ ...row, isOpen: verdictOf(row.effect) === "too close to tell" }))
      .sort((a, b) => Number(a.isOpen) - Number(b.isOpen) || b.effect.effect - a.effect.effect)
      .map(({ label, effect, note }) => bar(label, effect, scale, note)).join("")
  );
}
const bars = (rows: Row[]): string => charts(rows)[0]!;

export function writePage(content: Content, numbers: Numbers): string {
  const names = namesOf(content);
  const { first, second } = upgradesOf(content);
  const { gains, rules, forks, towns, pairs, played, examples } = numbers;
  const won = mean(played.map((run) => run.won ? 1 : 0));
  const error = 1.96 * Math.sqrt(won * (1 - won) / (played.length || 1));
  const findings = findingsOf(content, numbers);
  const split = (key: string) => {
    const [early, late] = [gains.early[key], gains.late[key]];
    const tell = (effect: Effect | undefined) =>
      !effect || verdictOf(effect) === "too close to tell" ? "?" : points(effect.effect);
    return `early ${tell(early)}, late ${tell(late)}`;
  };
  const upgradeRows = (ids: string[]) =>
    ids.map((id): Row => [names.tower(id), gains.all[`upgrade ${id}`], split(`upgrade ${id}`)]);
  const [firstChart, secondChart] = charts(
    upgradeRows(first.map(({ id }) => id)),
    upgradeRows(second.map(({ type }) => type.id)),
  );
  const buffTowers = Object.keys(gains.all).flatMap((key) =>
    key.match(/^buff for (\S+)$/)?.[1] ?? []
  );
  const lost = played.filter((run) => !run.won);
  const byStop = Array.from(
    { length: 15 },
    (_, column) => lost.filter((run) => run.end.column === column),
  );
  const most = Math.max(1, ...byStop.map((runs) => runs.length));
  const killers = [
    ...Map.groupBy(lost, ({ end }) => `${names.kind(end.kind as Stop["kind"])}: ${end.gang}`),
  ]
    .sort((a, b) => b[1].length - a[1].length).slice(0, 5);
  const styles = [
    ...Map.groupBy(
      played.filter((run) => run.won),
      ({ damage }) =>
        Object.entries(damage).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) =>
          names.tower(id)
        )
          .join(" and "),
    ),
  ].filter(([, same]) => same.length > 0.01 * played.length)
    .sort((a, b) => b[1].length - a[1].length).slice(0, 6);
  const battles = played.flatMap((run) => run.battles);
  const opening = (from: number, to: number) => {
    const list = battles.filter(({ column, bought }) =>
      column >= from && column <= to && bought.length > 2
    );
    const starts = [...Map.groupBy(list, ({ bought }) =>
      bought.slice(0, 3).map((entry) => {
        const [, id, level] = entry.split("@")[0]!.match(/^(.*?)(\d?)$/)!;
        return names.tower(id!) + (level && level !== "1" ? ` ★${level}` : "");
      }).join(" → "))].sort((a, b) => b[1].length - a[1].length).slice(0, 4);
    return starts.map(([name, same]) =>
      `<li><b>${percent(same.length / list.length)}</b> ${escape(name)}</li>`
    ).join("");
  };
  const rule = (
    key: string,
    label: string,
  ): [string, Effect | undefined] => [label, rules[`rule ${key}`]];
  const kinds = (vault: string) =>
    (["wanted", "town", "camp", "mystery"] as const).map((kind): Row => [
      names.kind(kind),
      forks[`to ${kind}, vault ${vault}`],
    ]);
  const [fineChart, lowChart] = charts(kinds("fine"), kinds("low"));
  const buys = (when: "early" | "late"): Row[] => [
    ["An upgrade", towns[when]["buy upgrade"]],
    ["A bonus", towns[when]["buy bonus"]],
    ["The gunsmith", towns[when]["buy buff"]],
    ["The doctor", towns[when]["buy gold"]],
  ];
  const [earlyChart, lateChart] = charts(buys("early"), buys("late"));

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>What wins in Frontier Defense</title><style>${STYLE}</style></head><body>
<header><div><h1>What wins in Frontier Defense</h1>
<p>${escape(numbers.player[0]!.toUpperCase() + numbers.player.slice(1))} won <b>${
    percent(won)
  }</b> (±${Math.round(100 * error)}) of its runs. This report compares ${
    numbers.runs.toLocaleString("en")
  } runs, most of which are the same up to one moment and then differ in one thing.</p>
${
    numbers.changes.length > 0
      ? `<p><b>Not the published game.</b> Changed for this report: ${
        escape(numbers.changes.join(", "))
      }</p>`
      : ""
  }
<h2>What stands out</h2>
${
    findings.length > 0
      ? `<ol class="finds">${
        findings.slice(0, 8).map(({ title, text, isGood }) =>
          `<li class="${isGood ? "" : "bad"}"><b>${escape(title)}</b><span>${
            escape(text)
          }</span></li>`
        ).join("")
      }</ol>`
      : "<p>Nothing that is certain enough.</p>"
  }</div></header>
<main>
<section><h2>Upgrades</h2><p>How many percentage points an upgrade adds to the chance of winning the run, compared with not having it. The thin line shows where the real value could be. A question mark means that it is too close to tell.</p>
<div class="two"><div><h3>First upgrades</h3>${firstChart}</div><div><h3>Second upgrades</h3>${secondChart}</div></div></section>
<section class="alt"><h2>Buffs, bonuses and money</h2>
<div class="two"><div><h3>A buff for this tower</h3>${
    bars(buffTowers.map((id) => [names.tower(id), gains.all[`buff for ${id}`]]))
  }</div>
<div><h3>Bonuses</h3>${
    bars(content.run.bonuses.map(({ id }) => [names.bonus(id), gains.all[`bonus ${id}`]]))
  }
<h3>Kind of buff, compared with the average one</h3>${
    bars(content.run.buffs.map(({ id }) => [names.buff(id), gains.all[`kind ${id} vs similar`]]))
  }
<h3>Money</h3>${
    bars([["100 nuggets", gains.all["nuggets 100"]], ["$300 for the vault", gains.all["gold 300"]]])
  }</div></div></section>
<section><h2>Strategies</h2>
<div class="two"><div><h3>If the AI follows one line of upgrades</h3><p>It takes everything that belongs to it, whenever it can. Compared with its free choice.</p>
${bars(second.map(({ type }) => rule(`follows ${type.id}`, `Towards ${names.tower(type.id)}`)))}
<h3>If it never takes this upgrade</h3>${
    bars(first.map(({ id }) => rule(`without ${id}`, `Without ${names.tower(id)}`)))
  }${
    numbers.second
      ? `<h3>The same with the AI before it</h3><p>It learned separately. What only one of them needs is a habit, not a rule of the game.</p>${
        bars(first.map(({ id }): Row => [
          `Without ${names.tower(id)}`,
          numbers.second![`rule without ${id}`],
        ]))
      }`
      : ""
  }</div>
<div><h3>Which towers do most of the damage in won runs</h3><ul class="plain">${
    styles.map(([name, same]) =>
      `<li><b>${percent(same.length / (played.length - lost.length || 1))}</b> ${escape(name)}</li>`
    ).join("")
  }</ul>
<h3>Two first upgrades together</h3><p>More or less than the sum of both.</p>
${
    bars(
      Object.entries(pairs).flatMap(([key, effect]): [string, Effect][] => {
        const ids = key.match(/^pair (\S+) (\S+)$/)?.slice(1);
        return ids ? [[ids.map(names.tower).join(" + "), effect]] : [];
      }),
    )
  }</div></div></section>
<section class="alt"><h2>Route and towns</h2><p>What it brings to ride there instead of to a skirmish, and to buy this first instead of nothing.</p>
<div class="two"><div><h3>With a good vault</h3>${fineChart}<h3>With less than 60% in the vault</h3>${lowChart}</div>
<div><h3>In early towns</h3>${earlyChart}<h3>In late towns</h3>${lateChart}</div></div></section>
<section><h2>Battles</h2>
<div class="two"><div><h3>What it changes if the AI…</h3>${
    bars([
      rule("never trains towers", "never trains towers"),
      rule("builds at most five towers", "builds at most five towers"),
      rule("gets no interest", "gets no interest"),
    ])
  }</div>
<div><h3>What it buys first, stops 1 to 5</h3><ul class="plain">${
    opening(0, 4)
  }</ul><h3>Stops 10 to 15</h3><ul class="plain">${opening(9, 14)}</ul></div></div></section>
<section class="alt"><h2>Turning points</h2>
<div class="two"><div><h3>Where runs are lost</h3>${
    byStop.map((runs, i) =>
      `<div class="row"><span>Stop ${
        i + 1
      }</span><i class="full"><u class="bad" style="left:0;width:${
        (100 * runs.length / most).toFixed(1)
      }%"></u></i><b>${percent(runs.length / (played.length || 1))}</b></div>`
    ).join("")
  }</div>
<div><h3>Against whom</h3><ul class="plain">${
    killers.map(([name, runs]) =>
      `<li><b>${percent(runs.length / (lost.length || 1))}</b> ${escape(name)}</li>`
    ).join("")
  }</ul>
<h3>Which decisions matter</h3><p>If the AI decides at random, or always in the same way.</p>${
    bars([
      rule("rides anywhere", "Any route"),
      rule("takes any reward", "Any reward"),
      rule("buys anything in town", "Buys anything"),
      rule("buys nothing in town", "Buys nothing"),
      rule("hunts wanted gangs", "All wanted gangs"),
      rule("avoids wanted gangs", "No wanted gangs"),
    ])
  }</div></div></section>
<section><h2>Example runs</h2>${
    examples.map((example) => tellRun(example, names)).join("")
  }</section>
<section class="alt"><h2>How far to trust this</h2>
<ul><li>It shows what works <b>for this AI</b>. Something it plays badly looks weak here, although it may be strong in your hands.</li>
<li>Every range contains the real value in about 95 of 100 cases. With so many numbers, a few will be wrong.</li>
<li>Nothing is compared between runs that had something and runs that did not. That would be misleading, as runs that end early never get that far.</li></ul>
${
    numbers.check
      ? tellCheck(numbers.check, numbers.game)
      : ""
  }<p class="small">Game ${numbers.game}, ${
    numbers.date.slice(0, 10)
  }, ${played.length} complete runs of the AI, ${numbers.minutes} minutes.</p></section>
</main></body></html>
`;
}

function tellCheck(check: NonNullable<Numbers["check"]>, game: string): string {
  const rows = check.tenths.map(({ count, said, won }) =>
    // With fewer, the part that was won says little.
    count < 200
      ? ""
      : `<li><b>${percent(won)}</b> won, where the AI said ${percent(said)} (${
        count.toLocaleString("en")
      } moments)</li>`
  ).join("");
  return `<div class="two"><div><h3>How good the AI is</h3><p>On the same ${
    check.runs.toLocaleString("en")
  } runs, the new AI won <b>${percent(check.ours)}</b> and the one before it <b>${
    percent(check.current)
  }</b>. It learned for ${Math.round(check.hours)} hours${
    check.game === game ? "" : `, with version ${check.game} of the game`
  }.</p></div>
<div><h3>Whether its estimates are right</h3><p>What it said about its chance before every ride, and what came of it.</p><ul class="plain">${rows}</ul></div></div>
`;
}

function tellRun({ title, run, turns, draws }: Example, names: ReturnType<typeof namesOf>): string {
  const main = Object.entries(run.damage).sort((a, b) => b[1] - a[1]).slice(0, 2)
    .map(([id]) => names.tower(id)).join(" and ");
  const rows = turns.map(({ column, vault, nuggets, options, taken, before }) => {
    const took = options[taken];
    const others = options.filter((_, i) => i !== taken).sort((a, b) => b.chance - a.chance);
    const fought = before
      ? `<small>${before.place}: ${
        before.stolen > 0 ? `$${before.stolen} stolen` : "nothing stolen"
      }</small>`
      : "";
    if (!took) {
      return `<li><em>${
        run.won ? "Won" : "Lost"
      }</em><div>${fought}<small>$${vault} in the vault</small></div></li>`;
    }
    // About what chance alone rarely does.
    const clear = 1.4 / Math.sqrt(draws);
    const better = others.some((other) => other.chance > took.chance + clear);
    return `<li><em>${percent(took.chance)}</em><div>${fought}<b>${escape(took.name)}</b>` +
      (others.length > 0
        ? `<span class="${better ? "warn" : ""}">instead of ${
          others.map(({ name, chance }) => `${escape(name)} (${percent(chance)})`).join(", ")
        }</span>`
        : "") +
      `<small>${
        column === 0 ? "Start" : `Stop ${column}`
      }, $${vault}, ${nuggets} nuggets</small></div></li>`;
  }).join("");
  return `<details><summary><b>${escape(title)}</b> with ${escape(main)}, ${
    run.won ? `$${run.vault} left` : `lost at stop ${run.end.column + 1}`
  }</summary>
<p>The number is the chance of winning after the decision, from ${draws} ways in which the rest could go. Small differences are chance.</p><ol class="run">${rows}</ol></details>`;
}

const STYLE = `
:root{color-scheme:light dark;--sky:light-dark(#7ed0d2,#0b4348);--bg:light-dark(#fff,#0d2427);--alt:light-dark(#f3dfb0,#38331f);--ink:light-dark(#10292c,#eaf6f5);--dim:light-dark(#3f5958,#b0cbc9);--bad:light-dark(#c4261d,#ff7a66);--line:light-dark(#10292c2e,#eaf6f52e)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif;overflow-x:clip}
header,section{padding:clamp(28px,4vw,52px) max(5vw,16px)}header{background:var(--sky)}.alt{background:var(--alt)}
header>div,section>*{max-width:1120px;margin-inline:auto}
h1,h2{font-family:Rockwell,"Roboto Slab","Bitstream Charter",Georgia,serif;line-height:1.1;text-wrap:balance}h1{font-size:clamp(32px,5vw,48px);margin-block:0 12px}h2{font-size:clamp(24px,3vw,32px);margin-block:0 10px}
header h2{margin-top:28px}h3{font-size:17px;margin:22px 0 6px}p{max-width:70ch;margin-block:0 12px}section>p{padding-right:max(0px,100% - 70ch);max-width:1120px}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 clamp(28px,5vw,64px)}@media(max-width:760px){.two{grid-template-columns:minmax(0,1fr)}}
.finds{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(max-width:760px){.finds{grid-template-columns:minmax(0,1fr)}}
.finds li{background:var(--bg);border-radius:8px;padding:14px 16px}.finds b{display:block;font-size:18px;line-height:1.25;margin-bottom:4px}.finds .bad b{color:var(--bad)}
.row{display:grid;grid-template-columns:minmax(0,11em) minmax(0,1fr) 3em;gap:10px;align-items:center;padding:4px 0;font-size:15px}
.row small{display:block}.row i{position:relative;height:18px;background:linear-gradient(var(--dim),var(--dim)) 50% 0/1px 100% no-repeat}.row i.full{background:var(--line)}
.row u{position:absolute;inset-block:0;background:var(--ink)}.row u.bad{background:var(--bad)}.row s{position:absolute;top:8px;height:2px;background:var(--dim);outline:1px solid var(--bg)}
.row b{text-align:end;font-variant-numeric:tabular-nums}.open u{opacity:.25}
small,.small{font-size:13px;color:var(--dim)}.plain{list-style:none;padding:0;margin:0}.plain li{padding:4px 0}.plain b{display:inline-block;min-width:3.2em}
details{border-top:1px solid var(--line);padding:6px 0}summary{cursor:pointer;padding:10px 0;min-height:44px}
.run{list-style:none;padding:0;margin:0}.run li{display:grid;grid-template-columns:3.4em minmax(0,1fr);gap:12px;padding:8px 0;border-top:1px solid var(--line)}.run em{font-style:normal;font-weight:700;font-size:18px}.run b,.run span,.run small{display:block}.run span{font-size:14px;color:var(--dim)}.run .warn{color:var(--bad)}
`;
