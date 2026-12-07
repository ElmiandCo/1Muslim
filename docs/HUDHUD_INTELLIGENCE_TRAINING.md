# HudHud Intelligence Training and Evaluation

## Training rule

Use an evaluation-led improvement loop. Keep shared instructions, intent rules, and deterministic actions in the repository so every chat model can use the same behavior. Do not treat raw user conversations as training data, automatically rewrite production prompts from model output, or change model weights without an approved, measured experiment.

## Seed benchmark

`data/hudhud-evals/v1.jsonl` contains the first 100 synthetic scenarios:

| Category | Cases |
| --- | ---: |
| Natural conversation | 20 |
| Context, memory, and confirmations | 20 |
| Islamic knowledge and accuracy | 20 |
| Search, imagery, and shopping | 15 |
| Website navigation and execution | 15 |
| Interruptions and responsiveness | 10 |
| **Total** | **100** |

Each case has a stable ID, conversation turns, expected action, and a grading rubric. The cases are split into 80 development examples and 20 holdout examples. Do not use the holdout split to tune instructions; use it only to check that a fix generalizes.

Validate the dataset locally with:

```sh
node --test scripts/hudhud-eval-data.test.mjs
```

## Running the actual pipeline

The manual, owner-only GitHub Actions workflow `HudHud 100-Case Evaluation` posts the synthetic turns to the real HudHud `/api/discover/ask` route, grades the returned behavior, and stores a JSON report as a workflow artifact.

Configure these repository settings before the first run:

- Secret `OPENAI_API_KEY`: used only by the evaluation grader.
- Variable `HUDHUD_EVAL_ALLOWED_HOST`: the exact approved preview hostname, without scheme or path.
- Variable `HUDHUD_EVAL_JUDGE_MODEL`: an available OpenAI Responses API model.
- Optional secret `HUDHUD_EVAL_PROTECTION_BYPASS`: only if the Vercel preview uses Deployment Protection.

Then run the workflow manually with the full preview URL ending in `/api/discover/ask`. The code rejects the known production domains and requires the URL hostname to exactly match the approved host variable. The workflow is manual and owner-only; it is not scheduled.

A full run makes up to 100 HudHud preview requests and 100 grader requests. It uses synthetic prompts and a throwaway guest cookie, so it can consume the preview's API budget and up to 100 guest turns. Begin with a small limit such as 5, inspect the report, then run all 100 when the preview is configured. Service/auth/quota errors stop the run early.

The grader returns `pass`, `fail`, or `needs_review`. It must mark client-side actions as `needs_review` unless the API response proves they happened. The initial workflow is report-only: scores never change a prompt, model, branch, or deployment. Religious accuracy, destructive actions, purchases, permissions, and UI actions need human review.

## Improvement cycle

1. Run the benchmark only against a Vercel preview or approved staging URL. Never point it at the production domain.
2. Preserve the run report, including the preview URL, target revision when supplied, dataset version, grader model, case ID, rubric, observed response, and grade.
3. Treat the grader as an assistant. Human review is required for ambiguous language, Islamic claims, access control, purchases, deletions, and actions the API response cannot prove occurred in the UI.
4. Classify each miss: speech/intent parsing, missing context, unnecessary confirmation, unsupported claim, wrong tool/action, presentation selection, latency, or permission failure.
5. Fix the narrow source of the miss. Add a regression case. Rerun development cases and then the holdout set.
6. Promote only through a reviewed PR and the existing CI, Vercel preview, and production checks. A score alone never merges or deploys.
7. Expand from 100 cases only after the benchmark is stable; have a person review generated examples before adding them.

Use synthetic examples by default. If a real interaction is proposed as a training example, first remove identifying details and obtain the required user authorization. Never include passwords, session tokens, exact locations, payment data, or private notes.

## What “retraining” means here

The reliable cross-model update is a versioned instruction/tool contract plus regression cases. When HudHud misunderstands “yes, show me images,” improve the shared intent rule and test that exact follow-up. When a deterministic command fails, fix the parser or action handler. When it answers a religious question, verify cited Qur'an text against the app's authoritative source; an LLM grader cannot certify scripture.

Fine-tuning is optional and model-specific. It cannot retrain arbitrary third-party chat bots, and it is not needed to let a weaker chat model call the engineering workflow. As of 2026-12-07, OpenAI's documentation says new users cannot access its fine-tuning platform and eligible existing customers can create jobs only through 2026-12-15; the hosted OpenAI Evals service shut down on 2026-11-30. The implementation therefore uses a repository-owned benchmark and does not depend on either service. Check the current official guidance before any future fine-tuning experiment:

- [Supervised fine-tuning](https://developers.openai.com/api/docs/guides/supervised-fine-tuning)
- [Migrate from OpenAI Evals](https://developers.openai.com/api/docs/guides/evals)

If fine-tuning is considered while an eligible account still has access, first establish a human-reviewed baseline, keep a separate holdout set, train only on reviewed examples, compare the candidate against the same holdout, and retain a rollback path. No training job is started by this workflow.
