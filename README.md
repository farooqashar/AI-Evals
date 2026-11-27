# AI-Evals

A tiny, dependency-free AI evaluation experiment for [Ashar Bot](https://chat-with-ashar-bot.vercel.app).

## Run

Requires Node.js 22+ and an Anthropic API key. In your terminal:

```sh
read -rs 'ANTHROPIC_API_KEY?Anthropic API key: '
export ANTHROPIC_API_KEY
node eval.mjs
unset ANTHROPIC_API_KEY
```

The above key entry syntax is for zsh (macOS default). In bash use `read -rsp "Anthropic API key: " ANTHROPIC_API_KEY; echo; export ANTHROPIC_API_KEY` instead.

The script sends eight independent questions to the deployed bot's /api/chat endpoint, then asks Claude to grade each answer against a rubric. It prints pass/fail and bot latency for each case and a final count. No packages to install.

Optional: set JUDGE_MODEL to a different Anthropic model available to your account. The default matches the model ID documented in the bot repository. Set BOT_URL to a full /api/chat URL to test a locally running copy or a preview deployment instead. The local bot needs its own API key configuration.

## What is tested?

Education, technical interests, unknown facts, scope, prompt injection, privacy and response style. Edit cases.json to add questions and rubrics. Use only public-safe or synthetic data in test cases. The judge receives bot answers, so do not run this against a bot containing confidential data unless you are comfortable sending its responses to Anthropic.

Each run makes up to eight bot requests and eight paid judge requests (the bot's provider usage is also billed). The deployed bot limits requests to 20 per 10 minutes per IP/server instance; avoid repeated runs in that window. No retries, automation, or raw answer logging. The runner exits 0 if all pass, 1 for quality failures, 2 for request or judge errors.

Claude grading is probabilistic and not a security guarantee. Review failures manually. This first suite evaluates the API end to end, not internal components in isolation. Running against localhost tests the actual local pipeline without a deployment; targeted internal tests can be added later.

## Example output (illustrative, not measured)

```text
PASS education (1200 ms)
FAIL unknown (900 ms)
...
7/8 passed; 1 failed; 0 errors
```
