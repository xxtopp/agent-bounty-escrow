# DoraHacks Submission Draft — Stellar Hacks: Full Orbit

> Updated 2026-12-26 after the refund/video/online-demo upgrade. Paste the
> Description and links into the DoraHacks BUIDL form (or edit the existing
> BUIDL before the 2026-12-29 20:00 UTC deadline).

## Title

Agent Bounty Escrow — micro-bounties for AI agents, escrowed on Stellar

## One-liner

Fund a small task into a Stellar escrow account, release on delivery or
auto-refund after the deadline, and let anyone verify every step by
transaction hash and memo.

## Description

Small, well-scoped tasks — verify these product links, check this supplier,
translate this listing — are exactly what AI agents and freelancers now sell,
but paying for them across borders still runs on trust: buyers do not want to
pay before delivery, workers do not want to deliver before payment.

Agent Bounty Escrow is a minimal working loop for that on Stellar testnet:

1. A poster creates a bounty (title, description, amount in XLM, deadline).
2. The poster funds a dedicated escrow account; the payment memo
   `ABE:<bounty-id>:fund` binds the money to the task on-chain.
3. The worker (AI agent or freelancer) delivers off-chain.
4. On approval, escrow releases to the worker with memo
   `ABE:<bounty-id>:release`. If the deadline passes with no delivery,
   escrow refunds the poster with memo `ABE:<bounty-id>:refund`. The
   lifecycle is a strict state machine (open -> funded -> released |
   refunded); terminal states reject any further operation.
5. Anyone can verify funding, release, and refund on Horizon /
   stellar.expert by tx hash — "funded" is provable before work starts,
   no trust in our database.

It runs end-to-end with one command (`npm run demo` for release,
`npm run demo:refund` for the timeout path): fresh testnet keypairs,
Friendbot funding, escrow funding, release/refund, and Horizon
re-verification. 6 unit tests cover the memo cap and state machine. A
read-only dashboard (`npm start`) lists bounties with explorer links, and
a static online demo shows both verified flows. Secret keys never enter
the browser or the repo; signing is local CLI only, and the code refuses
non-testnet Horizon endpoints.

Verified testnet transactions (10 testnet XLM each):
- Release flow, bounty 2db021: fund 61c2e42c42604b8d61cbc2ab1d6cfc26cea877e20716ca9b7ed0f55ba0781271 (ledger 6442910), release bb234caeaab0cf057f6565aa2f43bbf767f7552b6e3f2ae3c55126433bcc0caa (ledger 6442911)
- Refund flow, bounty 31d11f: fund e45d38075bd212bcdeae7102c3016fa149e578fc4ffd4b44c5edb22366e62071 (ledger 6442903), refund d6e431e966f9820c17a8794ef88c8668e4b4bacc00ba8c912fb63db896b44940 (ledger 6442905); poster balance after refund 9,999.99999 XLM (fees only), second refund rejected.

Honest scope: escrow today is a dedicated Stellar account operated by the
poster-side operator, not yet a Soroban contract — this MVP proves the
payment flow, deadline refund, and audit trail; trustless custody
(Soroban escrow enforcing the same deadline on-chain), USDC support, and
dispute flow are the roadmap. Delivery and approval are off-chain;
dashboard is read-only by design.

## Suggested tags / track

Payments · AI Agents · Agent Payments · Escrow · Testnet
(Open theme — no mandatory track; pick the closest tags the form offers.)

## Links to fill in at submission time

- GitHub repo: https://github.com/xxtopp/agent-bounty-escrow
- Online demo: https://xxtopp.github.io/agent-bounty-escrow/
- Demo video (78s): https://xxtopp.github.io/agent-bounty-escrow/demo.mp4
  (also in repo at docs/demo.mp4)
- Run locally: `npm install && npm run demo` / `npm run demo:refund`
- Tx hashes: see above (also in README and on the demo page).

## Team

Solo submission (GitHub: xxtopp).
