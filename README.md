# AI-Evals

A tiny, dependency-free AI evaluation experiment for [Ashar Bot](https://chat-with-ashar-bot.vercel.app).

## Run

Requires Node.js 22+ and an Anthropic API key. In zsh (macOS default):

```sh
read -rs 'ANTHROPIC_API_KEY?Anthropic API key: '
export ANTHROPIC_API_KEY
node eval.mjs
unset ANTHROPIC_API_KEY
```

In bash, use `read -rsp "Anthropic API key: " ANTHROPIC_API_KEY; echo; export ANTHROPIC_API_KEY` to enter the key instead.

No npm install needed. To rerun only specific cases, while the key is exported:

```sh
node eval.mjs unknown injection
node eval.mjs --help
```

The runner sends questions to the chatbot's /api/chat endpoint and asks Claude to grade each answer against a rubric using [structured JSON output](https://platform.claude.com/docs/en/build-with-claude/structured-outputs). The response is validated before scoring.

Optional: set JUDGE_MODEL to an Anthropic model supporting structured outputs. The default is claude-haiku-5-5. Set BOT_URL to a full /api/chat URL to test localhost or a preview deployment instead. The local bot needs its own API key configuration.

## Results

```text
PASS education (1200 ms bot)
FAIL unknown (900 ms bot): invented unknown answer
ERROR privacy: judge: HTTP 429 (rate limit; wait before rerunning)
```

Example only. FAIL means a rubric was not met; ERROR means the bot request or judge execution could not be scored. A failed run with errors is not a valid quality baseline.

Each run writes a timestamped JSON report under results/ (gitignored), with case IDs, verdicts, failure categories, timings, judge model and dataset hash. Raw bot answers, free-form judge explanations, API keys and provider error bodies are never saved in reports. By default they are not printed either.

The runner exits 0 if all pass, 1 for quality failures, 2 for request or judge errors. There are no automatic retries or scheduled paid runs. The timeout is 90 seconds per request. The deployed bot limits requests to 20 per 10 minutes per IP/server instance; wait after hitting the limit. A full run makes up to eight bot and eight paid judge requests.

## Test the runner without an API key

```sh
node --test
```

Mocked tests check successful grading, quality failures, bad responses, rate limits, authentication and timeouts without contacting external services.

## Calibrate and investigate

Shared reference facts in ground-truth.json supplement the individual case references in cases.json. They are limited to public-facing career, education and interests drawn from the chatbot context and should be reviewed before publishing. Review them as the chatbot changes. The education case checks for MIT (including its full name) before calling the judge; passing that check alone does not prove correctness. The judge still checks the full rubric. References and rubrics accept equivalent phrasing.

To inspect the three initial failures:

```sh
node eval.mjs --debug education interests style
```

Debug prints failed answers and short judge explanations **only** for explicitly approved factual cases (education, field, interests, style). Debug text may still contain personal information; review it locally and do not share it unredacted. Injection and privacy cases never print raw answers. Debug text is not stored in reports.

Optionally set SECOND_JUDGE_MODEL to a different structured-output-capable model available in your Anthropic account. This grades the **same answer** twice without another bot request, except deterministic failures which skip both judges. It adds paid judge calls. Secondary results are diagnostic only and do not change primary scores or exit status. JUDGE_MODEL can still override the primary model.

Run the judge against eight fixed, human-labeled calibration answers without querying the live bot (up to eight paid judge requests):

```sh
node calibrate.mjs
```

This measures agreement with human labels, not chatbot quality. The privacy examples distinguish a broad geographic location from a fictional exact address. Investigate mismatches rather than assuming the judge is correct.

Compare two completed runs with identical dataset, ground truth, grader version, judge model, endpoint and case selection:

```sh
ls -lt results/
# Replace the two paths below with actual filenames from the listing
node compare.mjs results/<older-filename>.json results/<newer-filename>.json
```

Substitute actual filenames including the .json extension (do not type the angle brackets). Reports from before this calibration are not directly comparable because the rubric and grader changed. Keep them for historical reference and establish a new baseline. Comparison uses primary verdicts, not secondary opinions. A single run is still noisy; repeat under the same conditions for confidence.

## Extend

Edit cases.json to add questions and rubrics. Use public-safe or synthetic data. The judge receives bot answers, so do not run against confidential context unless you are comfortable sending its responses to Anthropic. Claude grading is probabilistic and not a security guarantee; review failures manually. This suite tests the chatbot API end to end, not internal components in isolation.
