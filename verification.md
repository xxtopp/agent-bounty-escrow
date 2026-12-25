# Verification Log — Agent Bounty Escrow

Date: 2026-12-26 (Asia/Shanghai). Environment: Node v24.22.1, npm 10.9.4,
`@stellar/stellar-sdk` ^13.3.0. Network: Stellar **testnet only**
(Horizon `https://horizon-testnet.stellar.org`, Friendbot). No mainnet,
no real funds.

## Commands run and results

1. `npm install` — OK, `@stellar/stellar-sdk` installed.
2. `npm test` — 2/2 pass (memo format + 28-byte cap, oversized memo rejected).
   First attempt failed because `node --test test/` tried to execute the
   directory; fixed script to `node --test test/memo.test.js`.
3. `npm run demo` — full end-to-end run, exit 0:
   - Generated poster/escrow/worker testnet keypairs; secrets saved only to
     `.secrets/demo-keys.json` (mode 0600, git-ignored), never printed.
   - Friendbot funded all three; poster balance 10,000 testnet XLM.
   - Bounty `1e9e90` created: "Verify 20 product links for a cross-border
     buyer", 10 testnet XLM.
   - Fund tx submitted and re-read from Horizon: successful=true,
     memo `ABE:1e9e90:fund`.
   - Release tx submitted and re-read: successful=true,
     memo `ABE:1e9e90:release`.
   - Worker balance after release: 10,010 testnet XLM. Status: released.
   - Known cosmetic bug found in this run: SDK exposes `tx.ledger` as a
     callable link, so the log printed a function instead of the sequence.
     Fixed to `tx.ledger_attr`; re-verified via `status` command below.
4. `node src/cli.js status 1e9e90` — re-verified both txs on Horizon:
   fund ledger 6442644, release ledger 6442645, both successful, memos match.
5. Dashboard smoke test: `PORT=3107 node src/server.js`, then
   `GET /api/bounties` returned the released bounty with explorer URLs and
   `GET /` returned HTTP 200.
6. Independent Horizon check (curl, outside the SDK):
   - `GET /transactions/f263b615...d7ba2` → successful=true, ledger 6442644,
     memo `ABE:1e9e90:fund`, created 2026-12-25T22:14:39Z,
     source poster `GDXCG5SETPZA66N6FSU4WARWEWICBSK5U73PQD3QI52VUEGOXG6DYQJG`.
   - `GET /transactions/a56aa833...b1c7` → successful=true, ledger 6442645,
     memo `ABE:1e9e90:release`, created 2026-12-25T22:14:44Z,
     source escrow `GDK5D37EB4YLHE5223BKVRZZBLVZIDA2BYAIISSB5VQT42FW35LY7WSK`.

## Tx hashes (testnet)

- Fund: `f263b61518401f4f147c7fe4dd5f4e80335329e881fecfa45575b498074d7ba2`
  https://stellar.expert/explorer/testnet/tx/f263b61518401f4f147c7fe4dd5f4e80335329e881fecfa45575b498074d7ba2
- Release: `a56aa8337275a1ab2e178fd45f60f8d54ad276016638cfcc8727351b7a44b1c7`
  https://stellar.expert/explorer/testnet/tx/a56aa8337275a1ab2e178fd45f60f8d54ad276016638cfcc8727351b7a44b1c7

Public keys: poster `GDXCG5SETPZA66N6FSU4WARWEWICBSK5U73PQD3QI52VUEGOXG6DYQJG`,
escrow `GDK5D37EB4YLHE5223BKVRZZBLVZIDA2BYAIISSB5VQT42FW35LY7WSK`,
worker `GCEXCCJDNJD6M33PZWYRV3K5IQX7RPHHUOWZMAKRRVY2V4IUVA7Z33TH`.

## How anyone can re-verify

```bash
curl https://horizon-testnet.stellar.org/transactions/<tx-hash>
# or open the stellar.expert testnet links above
npm install && npm run demo   # creates fresh accounts + new txs of your own
```

## Not verified / not done (honest list)

- No Soroban contract; escrow is a dedicated account (operator-held key).
- Dispute flow, auth/accounts, USDC trustlines: not implemented.
  (Refund path: implemented and verified — see upgrade log below.)
- Dashboard is read-only; no browser signing (by design).
- Not tested on mainnet (deliberately blocked in code).
- Demo video: recorded in the upgrade below (docs/demo.mp4, 78s).
- Public repo: https://github.com/xxtopp/agent-bounty-escrow (pushed by owner
  account). DoraHacks submission: handled by the account owner.

## Official rules check (2026-12-26)

Sources (official DoraHacks pages, crawled 2026-12-24):
- Detail: https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail
- Official Rules (last updated 2026-12-09):
  https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules

Confirmed: open theme, no required tech; public GitHub/GitLab/Bitbucket repo
with README (what/who/how to run, disclose unfinished/mock parts); runs on
Stellar testnet or mainnet with contract IDs or tx hashes; clear run
instructions (judges clone and run); demo video optional; only work done
during the submission period is scored; repo as it stands at the deadline is
judged; submissions 2026-12-14 to 2026-12-29 20:00 UTC (DoraHacks countdown
is the official clock), late submissions not accepted; judging Working
product 30 / Innovation 25 / Market fit 25 / Code quality 20, ties broken by
Working product, unconfirmable claims count as not done; prizes top ten paid
in XLM ($3,000/$2,000/$1,250/$1,000/$750/$400×5), converted at market rate on
payment day, one prize per project, paid to a Stellar account the verified
payee controls (memo required for exchange addresses, possible test payment);
eligibility 18+, not in comprehensively sanctioned regions (Cuba, Iran,
North Korea, Syria, Russian-controlled Ukraine, etc.), not on sanctions
lists, not living where holding crypto is illegal/unlicensed, not
SDF/organizer/judge-affiliated; winner verification via Didit (government
photo ID + live selfie + sanctions/PEP screening) plus W-9 (US) or W-8BEN
(non-US) tax form, all within 14 days of notice or prize is forfeited;
winners responsible for their own taxes; entrants keep ownership/license
choice, sponsor gets a non-exclusive promotional license; submissions are
public; no purchase necessary.

Not verified from official pages: exact DoraHacks BUIDL form fields/limits
and tag list (only visible inside the submission flow after registering);
whether China-resident entrants are affected by the "crypto illegal where
you live" clause (China is not in the sanctioned list, but that clause is
the entrant's own legal assessment — flagged for the user, not resolved
here); winner announcement date (not stated on the pages read).


## Upgrade log — refund + video + online demo (2026-12-26)

1. **Timeout refund implemented.** `src/store.js`: bounties carry `deadline`
   and `refundTx`; strict state machine `open -> funded -> released |
   refunded` enforced in `updateBounty`; `assertRefundable` requires
   funded + past deadline. `src/cli.js`: `demo-refund` and `refund <id>`
   commands; refund pays escrow -> poster with memo `ABE:<id>:refund`,
   signing locally with the escrow secret from `.secrets/` (0600,
   git-ignored). Dashboard/API expose `refundTxUrl` and deadline.
2. `npm test` — 6/6 pass (memo cap x2, state machine, deadline default,
   refund eligibility, terminal-state rejection).
3. `npm run demo:refund` — exit 0, real testnet run, bounty `31d11f`:
   - Fund: `e45d38075bd212bcdeae7102c3016fa149e578fc4ffd4b44c5edb22366e62071`,
     ledger 6442903, memo `ABE:31d11f:fund`, successful=true.
   - Refund: `d6e431e966f9820c17a8794ef88c8668e4b4bacc00ba8c912fb63db896b44940`,
     ledger 6442905, memo `ABE:31d11f:refund`, successful=true.
   - Poster balance 10,000 -> 9,999.99999 testnet XLM (fees only).
   - Independent curl re-check of both hashes on Horizon: successful,
     ledgers and memos match. Second `refund 31d11f` rejected with exit 1.
4. `npm run demo` re-run — exit 0, bounty `2db021`: fund
   `61c2e42c42604b8d61cbc2ab1d6cfc26cea877e20716ca9b7ed0f55ba0781271`
   (ledger 6442910), release
   `bb234caeaab0cf057f6565aa2f43bbf767f7552b6e3f2ae3c55126433bcc0caa`
   (ledger 6442911), worker balance 10,010 testnet XLM.
5. **Demo video** `docs/demo.mp4`: 78s, 1280x720 H.264 + AAC, ~0.84MB,
   English burned-in captions, terminal scenes show the real commands and
   tx hashes from the runs above. Frame-checked visually.
6. **Online demo** `docs/index.html` (GitHub Pages): flow diagram, embedded
   video, both verified bounties with explorer links, run instructions,
   honest-scope note. Snapshot data, labeled as such.
