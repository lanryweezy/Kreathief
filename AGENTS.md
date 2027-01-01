# Rules for AI coding work on Kreathief

## Honesty

- Never show invented scores, votes, user counts, logos or testimonials.
- If a model call fails, say so. Do not return a made-up or random score.
- Label local rule-based checks as automatic checks, not as AI or an art director.
- Label any figure that is not measured as illustrative.

## Models

- Do not add new hardcoded model names. The aim is one registry shared by client and server.
- Check the model that really runs: client maps and server fallbacks can swap it.
- Log every fallback.

## Model calls

- Validate model JSON against a schema before using it.
- Keep safety settings on the server. Never let the browser turn them off.
- Support cancel and timeout, and refund credits when a call fails.

## Quality

- A test with no real model call does not measure design quality. Say which kind it is.
- Before changing prompts or models, run the same briefs before and after and compare renders.
- Human designers judge taste. Automatic checks cover overlap, contrast and text accuracy.

## Working habits

- Read the code path before claiming what it does.
- Run tests with NODE_ENV=test, then the type check.
- Do not commit or push unless the owner asks.
