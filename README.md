# Positive EV Betting

A local web app for exploring US sports moneyline prices and evaluating a bet you enter. It compares an offered price with a consensus derived from other sportsbooks. This is an estimate, not a prediction or a guarantee of profit.

## Run

Requires Node.js 20 or later. No dependencies are required.

1. Get an API key from [The Odds API](https://the-odds-api.com/).
2. Start the server: `ODDS_API_KEY=your-key npm start`
3. Open http://localhost:3000 and load a league. The key stays on the server; do not commit it.

You can run `npm start` without a key to use the manual probability calculator and parlay builder. Set `PORT` to change the local port.

The Odds API lists a free tier (500 credits per month as of December 2026); confirm current pricing, bookmaker coverage, and terms with the provider. A request for one league, US region, and h2h market normally costs one credit. Loading a league is explicit; there is no automatic polling. The response displays remaining credits when available.

## How it works

For each complete two-outcome market, the app converts decimal odds to implied probabilities, then removes the bookmaker's margin by dividing each implied probability by the sum of both. It averages those probabilities across reference books with equal weight. For a listed offer, that offer's own bookmaker is excluded, and at least two other complete books must remain. For a custom bet, select the offering book to exclude it, or select an outside book only if it really is not in the reference set. The estimated ROI is `probability × decimal odds − 1`; expected profit is stake × ROI.

The market consensus is not an independent statistical model. Books may copy each other, prices can be stale or unavailable to you, and estimates are sensitive to the reference books and method of removing margin. The app displays quote timestamps and never assumes a missing quote is zero. Only upcoming two-outcome moneylines are analyzed; different settlement rules, voids, pushes, ties, taxes and fees are not modeled. In markets where a tie pushes, the result is conditional on a win/loss and does not account for the chance of a push. Confirm the price, settlement rules, and availability before betting. Gambling involves risk; positive estimated EV does not guarantee winnings.

The manual probability calculator accepts your own independent win probability and American odds without fetching data. It assumes a binary win/loss bet and no fees.

The parlay builder multiplies your estimated win probabilities for two or more legs to estimate the chance that all legs win. This assumes the outcomes are independent; correlated legs, such as same-game parlays, can differ substantially and require a joint probability model. It does not account for pushes or voids, and it does not calculate parlay EV or payouts.

## Development

Run `npm test` for calculation, market selection, and server tests.
