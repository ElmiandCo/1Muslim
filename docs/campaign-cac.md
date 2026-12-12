# Campaign acquisition measurement (phase 1)

The existing Google tag is retained, with advertising storage/data/personalization defaulted off and Google Signals disabled. Do not add third-party user-level purchase, signup, prayer, Qur'an, chat or religious-interest conversion signals. Existing general Google Analytics page-view behavior still requires a separate consent/data-flow review.

## Campaign link
Use a **neutral campaign identifier** (not a person, belief, keyword, or audience description), e.g. `https://1muslim.live/?utm_campaign=c_dec2601`. The optional first-party consent notice appears on tagged landings only. Acceptance stores the opaque code in the same browser tab for at most 24 hours. Decline does not affect access. A member can turn measurement off before creating checkout. No ad click ID, UTM term or content is stored by the new feature.

A new Stripe Checkout Session receives the opaque code as session-only metadata. A previously open session retains its original metadata. Neither payment amount nor entitlement rules are changed. Checkout starts and confirmed payments come from the existing membership_orders ledger; only its verified paid status counts, not a browser success redirect. Session metadata is visible to the payment processor and authorized finance staff, not sent to ad platforms by this implementation.

## Read-only operator report
After deployment and an approved test checkout, use the real ad platform's spend for the identical UTC date window. No production payment is needed to verify the test flow. Supply server-only credentials securely; never commit them.
```sh
node --experimental-strip-types scripts/campaign-cac-report.mjs --campaign c_dec2601 --from 2026-12-01 --to 2027-01-01 --spend-cents 10000 --live
```
The end date is exclusive. The spend amount above is an example, not actual spend. Omit `--spend-cents` if unknown; CAC is then null. Zero new attributed payers also produces null, not a misleading zero CAC. The report scans bounded membership ledger history and fetches relevant Stripe sessions only; run on demand, not per user or pageview. First observed paid v1 membership includes a first Security, Unlocked or Pro purchase, excludes sponsorship-only orders and subsequent upgrades; legacy history is not integrated. The report also separates first recurring Unlocked/Pro subscription acquisitions and their CAC, even if the customer previously purchased Security Access. Attribution is directional, opt-in, same-tab and not fraud-proof. Refunds, renewals, Stripe fees, trial-serving costs, usage limits, sign-up attribution and automatic ad-spend ingestion are separate workstreams; this report is not a profit statement.

## Release gates
Run `node --experimental-strip-types --test scripts/campaign-cac.test.mjs`, TypeScript and full build; verify Stripe sandbox checkout, consent refusal, expiry, reused session, no campaign/no consent, and verified payment. Inspect actual Google tag behavior with Tag Assistant; no new external conversion destination. Do not merge until checkout/security review and green CI + preview; do not run any live test charge. Review privacy disclosures and consent behavior for intended jurisdictions before production.
