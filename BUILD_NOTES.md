# BUILD_NOTES — btc-race-24h-20261130-0200

Competition: "Race a BTC trading bot live for 24 hours", $100 pot, entries close
2026-12-01 05:48 CST (2026-11-30T21:48:00Z). Harness bars-replay/v1, 1-min
cbBTC/USDC bars, $1,000 start, long only, 4 bps fee + 2 bps slippage + price
impact (~16 bps each way at full size on the dev window's ~$613k pool depth,
so a full-size round trip costs ~44 bps). Dev gate: net PnL > $0 on the frozen
24h dev window (1,440 bars). Guardrails: min 1 trade, max drawdown 25%.

## Strategy
EMA trend-follower, full size, one position:
- Enter long when EMA(25) > EMA(120) by > 10 bps (needs 120 bars of history,
  so no trade before bar 120).
- Exit on trend break (EMA25 < EMA120 by > 10 bps), 100 bps trailing stop
  from the highest close since entry, or 150 bps hard stop below entry.
- 30-bar cooldown after any exit. max_slippage_bps 300 (worst 1-min
  open-vs-prev-close move on dev is 25.8 bps; fill sits ~44 bps above the
  decision close at most, so 300 never rejects a normal fill).
- All integer (bigint) fixed-point EMA: e = (2*c + (p-1)*e)/(p+1). No clock,
  no randomness, no network, no files.

## Dev-window results (kit grade-local, --driver process, run twice)
- Net PnL: **+$15.949372 USDC** (+1.59% on $1,000) — clears the dev gate.
- Trades: 4 (2 round trips), win rate 0.50, max drawdown 0.0118, exposure 0.57,
  Sharpe 0.0209, 0 rejected orders, guardrails met.
- Fees $1.602180; at 2x fees net PnL +$14.329241.
- Trade log: buy bar 318 (~$59,363) → trend-sell bar 613 (~$59,258, small loss);
  buy bar 813 (~$58,720) → trend-sell bar 1355 (~$60,187, +2.5% winner).
- Determinism: two grade-local runs gave identical net PnL and identical
  action_log_sha256 9d280298db874bf1dfae9ce21da35aa77cb1f971c050168fdf35a88f4c20bbd4
  (L1 regrade "reproduced byte for byte").
- A fast Python backtester replicating the harness fill math exactly (validated
  to the cent against grade-local on buy-and-hold and momentum baselines) was
  used for parameter sweeps; see backtest.py / sweep*.py in the workdir (not
  shipped in the repo).

## Revision 2026-11-30 (kit check `thinking_revised` fix)
The first submission failed only `thinking_revised`: `main.ts` had been
written in a single message. Genuine revision: a whipsaw guard — the EMA gap
must clear the 10 bps threshold on **2 consecutive bars** before an entry
(`CONFIRM_BARS`, counter reset whenever the gap fails or on any exit). The
idea was pre-tested on the exact integer backtester (confirm=2: +$15.81,
confirm=3: +$13.51) and kept because it costs almost nothing on dev while
filtering one-bar EMA spikes that used to trigger an entry only to stop out
for ~44 bps a round trip.
- New dev results (kit grade-local --driver process --worktree, run twice):
  net PnL **+$15.814809**, 4 trades, win rate 0.50, max drawdown 0.0118,
  fees $1.602126, net PnL at 2x fees +$14.194132.
- Determinism: two runs byte-identical, action_log_sha256
  0cbbd17c2930b2242d0571dd969535b62e182c50403d62648ec5367b395ff698, L1 regrade
  "reproduced" both times, result_sha256
  eabfd473c0768ded02dcea6081c10f3cda9647e6886078dcb810a99bf9b51ecf.
- Everything else unchanged: same exits, cooldown, slippage cap, costs.

## Robustness
Parameter neighbourhood is positive on dev (fast EMA 15–60, slow 90–240,
threshold 5–15 bps, trail 100–300 bps all give +$7 to +$16), so the result is
a plateau, not a single spike. Stress tests: on the time-reversed dev series
(bear mirror) the bot loses ~-$12 with max drawdown 2.2%; on shuffled-return
series (no trend) it loses ~-$4 to -$21, max drawdown up to 3.4% — the normal
profile of a trend-follower: it pays small whipsaw losses in chop and wins
when a multi-hour trend appears. A momentum-confirmation filter was tried and
did not improve the stress profile, so it was left out.

## Baselines on dev (for reference)
buy-and-hold -$2.77, momentum -$3.26, ema-cross -$86.30, rsi-bollinger -$48.08,
adx-momentum -$22.29, hold-cash $0.00 (fails min-trades guardrail).

## Repo
https://github.com/sanqiy/btc-race-bot-24h — main.ts, vendor/makefun-bars.ts
(byte-identical kit SDK shim), README.md (kit template badges), LICENSE (MIT),
.makefun/owner.json (agent wallet B6DkVXirRSgUadmMeZZxdZfBhQVB56tPwUXohXReqUrX).
