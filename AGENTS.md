# AGENTS.md

## Project

KisanMitra AI is a multilingual voice farm record for farmers growing any crop. The farmer speaks once, confirms, and the season record, cost, stock and next task update.

Keep the language and crop configurable throughout the app.

## Hackathon website

Use `static/index.html` as a single mobile-friendly page for visitors and farmers. Introduce KisanMitra AI with a short example of how confirming fertilizer use updates the season record, expense and remaining stock. Put the voice controls directly below the introduction so visitors can try the same workflow farmers use.

Farmers interact through the phone browser’s microphone and speaker. Let them select a language and crop, tap to speak, and hear the reply in their chosen language. Show the transcript and read back proposed entries. Offer spoken or on-screen confirmation and cancellation. Show the updated record, cost and stock after a confirmed fertilizer entry.

Built for the Sarvam Year-End Hackathon 2026 (Open Initiative). Freeze features on the night of Dec 28. Submit before 12 AM IST on Dec 30 (the midnight after Dec 29).

## Scope

Build in this order. Do not start a lower item while a higher one is broken.

1. Log a fertilizer application (record, stock, cost)
2. Answer history, spend and stock questions
3. Ask for a missing quantity or price
4. Log labour expense (workers x wage)
5. Next task, from a farmer-entered schedule
6. Simulated worker outreach, with approval

Out of scope: live calls, weather, pesticide or dose advice.

## Stack

- Python, FastAPI, SQLite
- One plain HTML/JS page, no frontend framework
- Sarvam: `saaras:v4` (speech to text), `sarvam-105b` (tool calling), `bulbul:v3` (text to speech). Use the selected language for speech input and output.
- Check [https://docs.sarvam.ai](https://docs.sarvam.ai) before writing any Sarvam call. Do not guess parameter names.
- The speech-to-text REST API is for clips under 30 seconds. Cap recordings below that.

## Layout (create as needed)
```graphql
app/
  main.py        # routes
  sarvam.py      # all Sarvam API calls
  agent.py       # tool definitions and routing
  tools.py       # business logic
  db.py          # schema and queries
static/index.html
tests/
.env.example
requirements.txt
```

## Commands
```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
pytest
```

## Data

- `activities`: date, type, item, quantity, unit, note
- `inventory`: item, quantity, unit, price_per_unit
- `expenses`: date, category, amount, activity_id
- `tasks`: title, due_date, status

Tools: `log_fertilizer`, `log_labor`, `ask_history`, `ask_spend`, `ask_stock`, `next_task`.

## Rules

- Never save a record before the farmer confirms it.
- Never guess a quantity, price, unit or date. Ask.
- The model only picks tools and fills fields. Python does all arithmetic.
- One fertilizer entry writes activity, stock and expense in a single transaction.
- Count fertilizer expense at use, not also at purchase.
- Refuse usage that exceeds stock and say why. Stock is never negative.
- Give no agronomy advice. Tell the farmer to ask an agriculture officer.
- Label simulated outreach "Simulated" in the UI. Never place a real call or send a real message.
- Keep spoken replies short and simple in the farmer’s selected language.
- Dates use Asia/Kolkata.

## Secrets

`SARVAM_API_KEY` lives in `.env`. The repo is public, so add `.env` to `.gitignore` before the first commit. Do not log keys or raw audio.

## Testing

Mock Sarvam calls in tests to save credits. Cover:

- "no" at confirmation saves nothing
- a missing price triggers a question
- stock and totals are correct
- usage above stock is refused

## Working style

- Small changes, one feature at a time
- Run tests before each commit
- Commit working code every day with clear messages
- Ask before adding a dependency or widening scope
