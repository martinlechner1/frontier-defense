# Checks: An AI That Shows Which Strategies Win

| Criterion | How to check it |
|---|---|
| Copies are exact | `deno task test`: copies of battles and runs end like the original, and changing one leaves the other |
| FR-003 | `deno task test`: later waves, mysteries and bets are replaced by others, and the inputs stay the same |
| FR-015 | Build before and after: the files in `dist/` are the same |
| SC-001 | `ai:night` plays 1,000 test runs with both AIs and prints both win rates and the difference with its certainty |
| SC-002 | The report compares the estimates with the results, one bar for each tenth |
| SC-003 | `ai:report` with the Powder keg at 45 damage and a radius of 1.6, and once with another upgrade that is 30 percent stronger. Both have to stand out |
| SC-004 | Two reports with different seeds: compare the three strongest and weakest upgrades |
| SC-005 | Times in the last line of `ai:night` and `ai:try` |
| US4 | Stop `ai:night` after 15 minutes and start it again. It goes on from the state after 10 minutes |
| SC-006 | The owner reads the report and names what they would tune |
