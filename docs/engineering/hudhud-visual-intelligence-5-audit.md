# Visual Intelligence 5.0 release notes

## Scope and evidence

The implementation starts from the #2061 handoff on top of the #2060 release of #2059, production bd83060. The in-flight reader transport work in #2056 does not touch the same paths. No Lab run, account role, billing rule or microphone permission was changed.

The December 9 baseline sampled the public image endpoint and fetched individual original files separately. Times include the test client's network path. They are single observations, not typical user latency.

| Public query | Search time | Candidates | First file check |
| --- | ---: | ---: | --- |
| dog running animal | 6.31 s | 8 | Running Dog, Openverse, 3.585 s. Second original returned HTTP 403. |
| squirrel | 7.07 s | 15 | Red squirrel, Openverse, 3.542 s. |
| new Apple products | 6.68 s | 6 | A literal apple with electronics, 3.443 s. |
| latest Apple iPhone | 3.39 s | 1 | Person with laptop, 2.256 s. |
| dog | 4.89 s | 14 | Dog photo, 3.485 s. |
| squirrel animal | 4.62 s | 13 | Gray squirrel metadata. |

The two animal first results inspected for the reported failures matched. An unavailable file is one reproducible failure path. No trace of the original white frame, pelican or vintage Mac was available to establish their cause. Two of the four inspected first results in the first four rows matched. Replaying those four captions against the new constraints accepts both correct results and suppresses both incorrect results. This is a rejection test, not evidence of four successful replacement photos. A missing licensed match leaves the neutral stage. The bounded current iPhone reference uses [Apple's phone lineup](https://www.apple.com/iphone/) and expires on March 9, 2027. Recheck that reference before extending it.

Home applies contextual constraints and existing family moderation to provider candidates and checks the active sentence again before presenting. The owner workflow adds an independent image-content check for positive approvals. A source unavailable for verification can be dismissed locally. Signed Home rejection-only tickets cannot approve an image. The approved subject list is finite. Provider errors and unverified candidates can reduce coverage.

## Operational checks

- Run node --experimental-strip-types --test scripts/hudhud-visual-5.test.mjs for route, decision and ranking tests. The handler fixtures use synthetic accounts and local providers.
- The controlled Chromium and iPhone-sized WebKit checks covered denial, a simulated owner, 4 followed by 2 and Skip, Undo, interim topic lock, a spoken Yes command, private speech, dashboard, night toggle and exit. Additional browser cases covered stalls, failed images, slow images, reduced motion and credits. Physical devices and signed-in live microphone sessions remain separate checks.
- The additive migration was applied through the Supabase migration service. The binding requires the unique confirmed account already permitted by the server voice policy. Both tables deny guest and authenticated roles. A service-role insert and undo were exercised under rollback. Only the service may read the binding. The reviews grant limits updates to the undo timestamp.
- Dashboard estimates use the most recent 500 active reviews for this version. Roughly one in five non-Home rounds uses provider order after safety and rejection filtering. Those rounds do not promote candidates. First-choice accuracy stays unclassified until five held-out rounds span two subjects. Rejected switches are a proxy for unintended changes. Timing runs from a stable subject to a decoded, visible frame. Replacements restart the clock. No owner reviews were fabricated and there is no model retraining.
- Set HUDHUD_VISUAL_RANKING=off and redeploy to stop using review scores in public ranking. A full application rollback can use the preceding production deployment while leaving the isolated tables intact. Do not remove the schema or bypass a protected release gate.
