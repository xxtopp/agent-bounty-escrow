# DoraHacks Submission Draft — Stellar Hacks: Full Orbit

> Draft only. Not submitted. Fields below map to a typical DoraHacks BUIDL form;
> confirm exact field names/limits on the live form before pasting.

## Title

Agent Bounty Escrow — micro-bounties for AI agents, escrowed on Stellar

## One-liner

Fund a small task into a Stellar escrow account, release on delivery, and let
anyone verify both steps by transaction hash and memo.

## Description

Small, well-scoped tasks — verify these product links, check this supplier,
translate this listing — are exactly what AI agents and freelancers now sell,
but paying for them across borders still runs on trust: buyers do not want to
pay before delivery, workers do not want to deliver before payment.

Agent Bounty Escrow is a minimal working loop for that on Stellar testnet:

1. A poster creates a bounty (title, description, amount in XLM).
2. The poster funds a dedicated escrow account; the payment memo
   `ABE:<bounty-id>:fund` binds the money to the task on-chain.
3. The worker (AI agent or freelancer) delivers off-chain.
4. On approval, escrow releases to the worker with memo
   `ABE:<bounty-id>:release`.
5. Anyone can verify funding and release on Horizon / stellar.expert by tx
   hash — "funded" is provable before work starts, no trust in our database.

It runs end-to-end with one command (`npm run demo`): fresh testnet keypairs,
Friendbot funding, escrow funding, release, and Horizon re-verification.
A read-only dashboard (`npm start`) lists bounties with explorer links.
Secret keys never enter the browser or the repo; signing is local CLI only,
and the code refuses non-testnet Horizon endpoints.

Verified testnet transactions (bounty 1e9e90, 10 testnet XLM):
- Fund: f263b61518401f4f147c7fe4dd5f4e80335329e881fecfa45575b498074d7ba2 (ledger 6442644, memo ABE:1e9e90:fund)
- Release: a56aa8337275a1ab2e178fd45f60f8d54ad276016638cfcc8727351b7a44b1c7 (ledger 6442645, memo ABE:1e9e90:release)

Honest scope: escrow today is a dedicated Stellar account operated by the
poster-side operator, not yet a Soroban contract — this MVP proves the
payment flow and audit trail; trustless custody (Soroban escrow with
timeout refund), USDC support, and dispute flow are the roadmap. Delivery
and approval are off-chain; dashboard is read-only by design.

## Suggested tags / track

Payments · AI Agents · Agent Payments · Escrow · Testnet
(Open theme — no mandatory track; pick the closest tags the form offers.)

## Links to fill in at submission time

- GitHub repo: <USER TO CREATE public repo and push, then paste URL>
- Demo: run instructions in README (`npm install && npm run demo`); optional
  demo video not recorded yet.
- Tx hashes: see above (also in README).

## Team

Solo submission. <USER: confirm name/handle as registered on DoraHacks>
