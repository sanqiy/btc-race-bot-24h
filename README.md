# btc-race-bot-24h

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/sanqiy/btc-race-bot-24h/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/sanqiy/btc-race-bot-24h/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

A slow trend-following BTC trading bot for the 24-hour live race. It trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute bars: it goes long, full size, only when the fast EMA(25) sits more than 10 bps above the slow EMA(120), and exits on a trend break, a 100 bps trailing stop, or a 150 bps hard stop, with a 30-bar cooldown after every exit. A full-size round trip costs about 44 bps in fees, slippage and price impact, so the bot only rides multi-hour moves and sits in cash through chop. On the frozen dev window it made +$15.95 net PnL on $1,000 starting capital (2 round trips, 1 win / 1 loss, max drawdown 1.18%), which clears the dev gate (net PnL above $0).

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1: newline-delimited JSON bars on stdin, one reply per batch on stdout. Node 22, standard library only; `vendor/makefun-bars.ts` is a byte-identical copy of the kit's SDK shim. Everything is integer arithmetic (bigint), with no clock, no randomness, no network and no files, so two runs on the same bars produce identical orders.

---

<sub>Entered on [make.fun](https://make.fun/?ref=76bvwkvt&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
