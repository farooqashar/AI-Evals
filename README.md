# AI-Evals

A lightweight, dependency-free evaluation harness for JSON-over-HTTP AI chatbots. Define task-specific test cases, combine deterministic assertions with a Claude judge, calibrate the judge, and compare results over time.

[![CI](https://github.com/farooqashar/AI-Evals/actions/workflows/ci.yml/badge.svg)](https://github.com/farooqashar/AI-Evals/actions/workflows/ci.yml)

## Quick start

Node.js 22+; no npm install. Run the offline tests:

```sh
node --test
```

For live runs, export an [Anthropic API key](https://console.anthropic.com/settings/keys) securely. In zsh (macOS):

```sh
read -rs 'ANTHROPIC_API_KEY?Anthropic API key: '
export ANTHROPIC_API_KEY
node calibrate.mjs
node eval.mjs
unset ANTHROPIC_API_KEY
```

In bash, use `read -rsp "Anthropic API key: " ANTHROPIC_API_KEY; echo; export ANTHROPIC_API_KEY` instead.

The default target is [Ashar Bot](https://chat-with-ashar-bot.vercel.app), a personal chatbot. Use a local or authorized target for experimentation rather than repeatedly calling another person's deployment. A full eval makes up to eight bot and eight paid judge requests; calibration makes up to eight paid judge requests without querying the bot. The default bot limits requests to 20 per 10 minutes per IP/server instance.

## How it works

```mermaid
flowchart LR
  A[Cases and reference facts] --> B[Chatbot HTTP adapter]
  B --> C[Deterministic prerequisite]
  C --> D[Structured Claude judge]
  D --> E[PASS / FAIL / ERROR]
  E --> F[Local JSON report]
```

| File | Purpose |
| --- | --- |
| runner.mjs | HTTP calls, deterministic checks, structured judge |
| suite.mjs | Load suite and map JSON request/response |
| eval.mjs | Execute cases and write reports |
| calibrate.mjs | Grade fixed, labeled answers |
| compare.mjs | Compare compatible reports |
| evals/ashar-bot/ | Real chatbot example |
| evals/example/ | Fictional example for adapting another API |

## Case study: Ashar Bot

Owner-reported local run on November 29, 2026 (UTC), before the v1 packaging changes:

| Metric | Result |
| --- | --- |
| Live evaluations | 8/8 passed, 0 errors |
| Judge calibration | 8/8 matched expected labels, 0 errors |

The initial grader produced false failures because individual references lacked valid extra facts. Shared ground truth and fixed-answer calibration addressed this in the tested run. These are small smoke benchmarks, not proof of general accuracy, security or future pass rates.

## Use your own chatbot

Copy evals/example/ into a new suite directory and edit config.json, cases.json, ground-truth.json and calibration.json.

```sh
EVAL_SUITE_DIR=evals/my-bot BOT_URL=http://localhost:3000/api/chat node eval.mjs
EVAL_SUITE_DIR=evals/my-bot node calibrate.mjs
```

The target must accept a JSON POST and return a JSON answer. Set requestField to the input property (messages produces a one-turn chat array); responsePath is a dot-separated path with numeric array indices. extraBody supplies fixed non-secret fields. This v1 supports simple JSON chat endpoints, not streaming, authenticated target adapters, tools or agent traces. Extend suite.mjs for other contracts. Never commit API tokens or put them in URLs or config files.

Each case has id, question and rubric; optional reference, requiredPattern (case-insensitive regex prerequisite), and debugSafe. Shared ground truth supplements case-specific facts. Passing a regex does not establish correctness: the judge still grades the rubric. Calibration examples specify caseId, answer and expected PASS/FAIL.

Optional environment variables: BOT_URL, EVAL_SUITE_DIR, JUDGE_MODEL (default claude-haiku-5-5), SECOND_JUDGE_MODEL (another structured-output-capable model). A second judge grades the same answer, adds paid calls, and does not change the primary score.

## Debugging and regression checks

```sh
node eval.mjs --debug education interests style
ls -lt results/
```

Debug prints failed factual responses and explanations only for explicitly marked cases. Review locally; never share unredacted output. Raw responses, debug explanations, API keys and provider error bodies are not stored in reports. Bot answers are sent to the configured Anthropic judge, so avoid confidential data unless authorized.

Reports are timestamped JSON in gitignored results/. PASS means the rubric was met; FAIL means it was not; ERROR means execution/grading could not complete. Exit codes: 0 all pass, 1 quality failure, 2 execution/configuration error.

Run compare.mjs with two actual report paths from the listing. It checks dataset, ground truth, grader version, primary model, endpoint, adapter and case selection; both reports must have zero errors. Older reports without adapter metadata are intentionally not comparable. Establish a new v1 baseline. Judge outputs are probabilistic; review regressions rather than requiring a perfect score on every PR.

## CI and manual live runs

- CI runs node --test on pull requests and pushes to main without model API calls or secrets.
- Optional Live chatbot evals workflow runs only on main by manual dispatch. Add ANTHROPIC_API_KEY in repository Settings → Secrets and variables → Actions. Run from the Actions tab to calibrate, evaluate, and download the sanitized JSON artifact. Workflow logs and artifacts may be publicly visible on a public repo.
- No scheduled model usage or automatic quality gate for merges.

## Scope

v1 evaluates final chatbot answers, not internal retrieval or agent trajectories. More suites and tracing can be added later. Review facts, labels and commit history before making a private repository public. A passing privacy case is not a security guarantee.
