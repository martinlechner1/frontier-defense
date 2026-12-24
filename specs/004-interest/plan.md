# Implementation Plan: Interest on Saved Cash

**Branch**: `001-bank-defense` (continued) | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

## Summary

The bank pays 10 percent of the unspent cash after every wave but the last, at most $50. The rule
belongs to the simulation, its values to `data/round.json`. The HUD shows the next payment under the
cash and what a purchase would cost in interest.

## Technical Context

Unchanged from `001-bank-defense`: TypeScript, Deno, Canvas 2D and HTML, no new dependency.

## Constitution Check

| Principle | Result |
|-----------|--------|
| I. Approved specs | Approved on 2026-12-24 |
| II. Test-first rules | `tests/sim/interest.test.ts` and new cases in `content.test.ts` come first |
| III. Simulation apart | Rule in `src/sim/round.ts`, display in `src/web/` |
| IV. Content as data | `interest` in `data/round.json` |
| V. Performance | One calculation per change, no effect on the frame rate |
| VI. Simplicity | One function and one event |

## Design

- `data/round.json`: `"interest": { "share": 0.1, "limit": 50 }`. The share must be lower than
  `1 - refundShare` (FR-005), so that selling before the wave ends never pays off.
- `nextInterest(round, cash = round.cash)` gives the next payment. It is 0 when the next wave to end is
  the last one. The payment and the display use the same function, so they cannot differ.
- The payment happens when the phase changes from `wave` to `building`. Event `interestPaid` with the
  amount, only if it is greater than 0.
- `Option.interestLost` is what a purchase would cost at the next payment.
- The payment is shown at the cash and not as a banner, as new outlaws are announced at the same time.
- **Balance**: early waves get easier and bounties smaller, so that interest is a relevant part of the
  income. Late waves stay demanding. `play()` in `tests/content/play.ts` can hold back cash.
