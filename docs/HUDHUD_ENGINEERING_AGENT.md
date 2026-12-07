# HudHud Engineering Agent

## Purpose

A chat model is a request router. It does not need to understand the repository, write code, or hold GitHub/Vercel credentials. GitHub Actions starts a separate Codex worker that edits one isolated branch, runs checks, and opens a draft pull request.

## One task, one issue

Any chat model with an authorized GitHub integration can use the same simple task packet:

```markdown
## Goal
[What should change?]

## Expected behavior
[What should a user see or be able to do?]

## Acceptance criteria
- [Observable result]
- [Observable result]

## Constraints
[Known safety, design, or compatibility requirements]
```

Create an issue in `ElmiandCo/1Muslim` with that text. Then post the exact comment:

```
/engineer-run
```

The workflow starts only for the authenticated GitHub account `ElmiandCo`, on a non-PR issue, with that exact command. If a connected bot posts comments as its own app identity, the workflow correctly refuses to run; the owner must issue the command through an owner-authenticated GitHub connection.

## What happens

1. The workflow checks for the existing `OPENAI_API_KEY` Actions secret.
2. It checks out `main`, creates one task branch, and gives the coding worker the issue and repository instructions.
3. The worker has no GitHub token and no network access.
4. A trusted runner rejects edits to workflows, credentials, deployment settings, manifests, and migrations.
5. Validation runs without GitHub credentials. A separate trusted step pushes the branch and opens a draft PR.
6. Existing CI and Vercel preview checks continue to run. A person reviews the draft and marks it ready; the repository's verified production workflow remains responsible for any merge to `main`.

A failed check can still produce a draft PR for diagnosis, but it is never marked ready by this workflow. The agent does not deploy or claim production changed.

## Smallest bot instruction

Use this as the shared instruction for a less capable chat model:

> You are the 1Muslim Engineering Request Router. When the owner asks for a code change, turn the request into one GitHub issue using the task template in docs/HUDHUD_ENGINEERING_AGENT.md. Do not write code or claim a change is done. If and only if the GitHub connection is authenticated as ElmiandCo, post the exact comment /engineer-run on that issue. For status, inspect the issue, Actions run, draft PR, CI, and Vercel preview. Report links and actual state. Never merge, deploy, or claim success based on a plan or a draft PR.

The bot needs only issue-create/comment and read-status GitHub operations. It does not need a special model, advanced coding ability, or OpenAI API key.

## Setup and first-use checks

- `OPENAI_API_KEY` must exist under repository Settings → Secrets and variables → Actions.
- Optional repository variable `ENGINEERING_AGENT_MODEL` selects the worker model; otherwise the workflow uses its configured default.
- The first end-to-end use must verify the Actions run, draft PR, exact-head CI, Vercel preview, and the existing production gate. This branch does not merge itself.
