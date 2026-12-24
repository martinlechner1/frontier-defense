# Contract: Simulation

The only connection between the game rules (`src/sim/`) and the web layer (`src/web/`). The web layer
reads the state and gives commands. It never changes the state itself.

## Functions

```ts
validateContent(files: RawFiles): { content: Content } | { errors: string[] }
createRound(content: Content): Round
apply(round: Round, command: Command): Result
step(round: Round): GameEvent[]
```

- `apply` takes effect at once and does not advance time, so building works while paused (US3).
- `step` advances the round by exactly 1/60 s. After `won` or `lost` it does nothing.
- Both change the given round. The same content, and the same commands at the same steps, always give
  the same state.

## Commands

| Command | Rejected when |
|---------|---------------|
| `{ kind: "startWave" }` | a wave is running, or the round is over |
| `{ kind: "build", spot, tower }` | the spot is unknown or occupied, the tower type is unknown, the cash is too low, or the round is over |
| `{ kind: "upgrade", spot, specialisation? }` | the spot has no tower, the tower is at level 3, the specialisation is missing or unknown at level 2 or given at level 1, the cash is too low, or the round is over |
| `{ kind: "sell", spot }` | the spot is unknown or empty, or the round is over |

`Result` is `{ ok: true }` or `{ ok: false, reason }`. A rejected command changes nothing.

## Events

Events exist only so that the web layer can show effects. No rule depends on them.

| Event | Content |
|-------|---------|
| `shotFired` | spot, position where the shot will land, flight time, kind of effect |
| `exploded` | position, radius |
| `banditDefeated` | position, bounty |
| `healed` | position, radius |
| `bossAppeared` | name |
| `interestPaid` | amount, only if it is greater than 0 |
| `goldStolen` | amount |
| `phaseChanged` | new phase |

## Limits

- `src/sim/` imports nothing from `src/web/` and uses no browser API, no current time and no
  `Math.random`. A test checks the imports.
