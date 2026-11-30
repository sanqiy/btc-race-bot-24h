// BTC 24h race bot: slow trend-following on 1-minute cbBTC/USDC bars.
//
// Strategy (long only, one position, full size):
//   - Trend filter: EMA(25) above EMA(120) by more than 10 bps -> enter long,
//     confirmed on 2 consecutive bars (a one-bar spike is usually noise).
//     The 120-bar slow EMA needs two hours of history, so nothing trades before
//     bar 120; a 24-hour race is won on multi-hour trends, not on 1-minute noise.
//   - Exit on whichever comes first:
//       * trend break: EMA(25) falls below EMA(120) by more than 10 bps;
//       * trailing stop: close falls 100 bps below the highest close since entry;
//       * hard stop: close falls 150 bps below the entry close.
//   - After any exit, wait 30 bars before re-entering (avoids whipsaw re-entry
//     on the same chop that stopped the bot out).
//   - max_slippage_bps 300: a fill at the next bar's open sits at most ~26 bps
//     from the previous close on the dev window (worst 1-minute move), plus
//     2 bps modelled slippage and ~16 bps of own price impact at full size,
//     so 300 bps never rejects a normal fill but still guards a freak gap.
//
// Costs: a full-size round trip pays ~44 bps (4+4 fee, 2+2 slippage, ~16+16
// impact at the dev window's ~$613k pool depth), so a trade must catch a move
// materially larger than that. The trend filter + 100 bps trailing stop only
// let the bot ride moves of that size; in a trendless market it sits in cash.
//
// Determinism: every number is a bigint (prices at price_scale 5, EMAs in
// fixed point with the exact recurrence e = (2*c + (p-1)*e) / (p+1)), no wall
// clock, no randomness, no network, no files. Two runs on the same bars
// produce identical orders.

import { runBars, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const FAST_PERIOD = 25n;
const SLOW_PERIOD = 120n;
const THRESHOLD_BPS = 10n;
const TRAIL_BPS = 100n;
const STOP_BPS = 150n;
const COOLDOWN_BARS = 30;
const MAX_SLIPPAGE_BPS = 300;
// Whipsaw guard (added 2026-11-30): the EMA gap must clear the threshold on
// this many consecutive bars before an entry. A single-bar spike of the fast
// EMA above the slow one is usually 1-minute noise; requiring a second
// confirming bar keeps the bot out of chop that used to trigger an entry
// only to stop it out a few bars later for ~44 bps a round trip.
const CONFIRM_BARS = 2;
const BPS = 10_000n;

let emaFast: bigint | null = null;
let emaSlow: bigint | null = null;
let barsSeen = 0;
let peakClose = 0n;
let entryClose = 0n;
let cooldown = 0;
let confirmBars = 0;

/** One EMA step in exact integer arithmetic: e <- (2*c + (p-1)*e) / (p+1). */
function emaStep(prev: bigint, close: bigint, period: bigint): bigint {
  return (2n * close + (period - 1n) * prev) / (period + 1n);
}

await runBars({
  onBatch(state: BarsState) {
    const close = state.close(SYMBOL);
    if (close === null) return [];
    if (state.warmingUp) return [];
    barsSeen++;
    emaFast = emaFast === null ? close : emaStep(emaFast, close, FAST_PERIOD);
    emaSlow = emaSlow === null ? close : emaStep(emaSlow, close, SLOW_PERIOD);
    if (cooldown > 0) cooldown--;

    const held = state.positions.get(SYMBOL);
    const orders: OrderInput[] = [];

    if (held !== undefined && held.qty > 0n) {
      if (close > peakClose) peakClose = close;
      const trendBroken = emaFast * BPS < emaSlow * (BPS - THRESHOLD_BPS);
      const trailedOut = close * BPS < peakClose * (BPS - TRAIL_BPS);
      const stoppedOut = close * BPS < entryClose * (BPS - STOP_BPS);
      if (trendBroken || trailedOut || stoppedOut) {
        cooldown = COOLDOWN_BARS;
        confirmBars = 0;
        orders.push({ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
      return orders;
    }

    if (cooldown > 0) return [];
    if (barsSeen <= Number(SLOW_PERIOD)) return [];
    if (emaFast * BPS > emaSlow * (BPS + THRESHOLD_BPS)) {
      confirmBars++;
    } else {
      confirmBars = 0;
    }
    if (confirmBars >= CONFIRM_BARS) {
      confirmBars = 0;
      const cash = state.cash;
      if (cash >= BigInt(state.hello.fees.min_notional_quote_units)) {
        peakClose = close;
        entryClose = close;
        orders.push({ side: 'buy', symbol: SYMBOL, notional_quote_units: cash, max_slippage_bps: MAX_SLIPPAGE_BPS });
      }
    }
    return orders;
  },
});
