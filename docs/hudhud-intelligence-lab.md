# HudHud Intelligence Training Lab

The owner-only dashboard is available at `/admin/hudhud-lab`. It evaluates a fixed, synthetic 100-scenario pilot against the current assistant pipeline and a lab-only candidate treatment. The candidate treatment adds a confirmation resolver, model routing, and a small instruction update. It never changes production behavior unless a request carries the server-generated HMAC lab signature.

## Enable a paid run

The pilot is disabled by default. After the Supabase migration is applied and the owner authorizes API usage, set these server environment variables:

```text
HUDHUD_LAB_ENABLED=true
HUDHUD_LAB_BUDGET_USD=5
HUDHUD_LAB_BASELINE_SHA=<40-character production commit SHA>
```

Set these only in an isolated Vercel Preview deployment or local development. Paid runs are rejected in Production. In Preview, the runner targets that exact deployment URL (or an explicitly configured matching `HUDHUD_LAB_PIPELINE_URL`). Keep `HUDHUD_LAB_ENABLED` unset in Production.

The run uses the existing `OPENAI_API_KEY`; credentials are never returned to the browser. `HUDHUD_SESSION_SECRET` (or the existing `SUPABASE_SERVICE_ROLE_KEY` fallback) signs internal requests and synthetic guest cookies. Do not copy secrets into the dashboard or source tree. The baseline SHA must identify the production commit being compared; the candidate SHA is recorded from the Preview deployment.

Optional model overrides are `HUDHUD_LAB_FAST_MODEL`, `HUDHUD_LAB_REASONING_MODEL`, and `HUDHUD_LAB_ISLAMIC_MODEL`. Defaults are `gpt-4o-mini` for simple turns and `gpt-6.1-terra` for reasoning and Islamic questions. The current production baseline remains on `HUDHUD_REASONING_MODEL` and `HUDHUD_FALLBACK_MODEL`. Starting a paid run first checks that the configured models are available to the existing OpenAI project, without sending prompts.

The candidate uses the existing Chat Completions endpoint. Routing is an experiment, not a claim of improved accuracy; baseline and candidate results must be compared before release. GPT-6.1 Terra does not support fine-tuning. OpenAI's current fine-tuning guidance says the platform is closed to new users; use evaluation, prompts, and orchestration first. The lab does not create training jobs.

Image retrieval scenarios are skipped unless `HUDHUD_LAB_ALLOW_IMAGE_SEARCH=true`. That flag can call the separate image provider; its charges are outside the OpenAI token budget, so leave it off unless those provider costs are separately approved.

## Safety and repeat protection

Each scenario reserves worst-case OpenAI token cost for both variants before sending. Requests above the 500,000-byte prompt ceiling are refused. Exact prompt, completion, cache-read, and cache-write tokens are stored when the API returns them; missing usage falls back to the reserved estimate and pauses the run on provider errors. The database enforces a maximum $5 run budget and only one active claim at a time.

Runs contain only the committed synthetic scenario corpus. They use deterministic, signed guest identities and do not load member profiles, saved memories, audio, or conversation logs. Result tables are service-role only; the API checks the HudHud owner authority before reads or writes.

The same candidate configuration cannot start a second paid run. Change the model, candidate treatment version, or baseline before running again. A changed treatment reruns the full acceptance set so known failures are retested alongside the remaining scenarios. Human review is required for flagged answers; an unanswered review is not counted as a pass.

Run the local, no-network validation with:

```sh
npm run test:hudhud-intelligence-lab
```

The $ amount is computed from the rate sheet pinned in `app/lib/hudhud-intelligence-lab.mjs`; it is a metered estimate from token usage, not a billing-ledger read.

## Home visual and audio checks

The local Lab test command also executes client regression cases from
`scripts/hudhud-lab-home.mjs`. Run just those cases with
`node --experimental-strip-types --test scripts/hudhud-lab-home.mjs`.
They use synthetic image states, source captions, and in-memory audio
samples. They check swatches, color and object matching, narration,
stale or failed frames, and pause and restart timing for the microphone
and assistant. These measurements are separate from the fixed 100-prompt
pilot. They make no paid requests and do not train a model.
