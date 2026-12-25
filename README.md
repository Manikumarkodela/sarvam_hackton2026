# KisanMitra AI

KisanMitra AI is a multilingual voice farm record for farmers growing any crop. A farmer describes work in their preferred language, checks what the app heard and confirms the entry. The app then updates the season’s records, expenses and stock.

This project is in the planning stage for the Sarvam Year-End Hackathon 2026 (Open Initiative). The [project instructions](AGENTS.md) describe the planned implementation.

## How farmers will use the website

The hackathon website will explain how a spoken farm update becomes a record and let visitors try it on the same page. Farmers will use their phone’s browser, microphone and speaker without placing a call.

1. Choose a language and crop, then tap the microphone and describe the work or ask a question.
2. Hear the reply and see the transcript. For a new entry, the app asks for missing details and reads back the proposed record.
3. Say yes or tap **Confirm** to save. Say no or tap **Cancel** to discard the entry.

For example, if a farmer confirms using 5 kg of fertilizer from a stock of 20 kg priced at ₹6 per kg, the website will show the application, ₹30 in expenses and 15 kg remaining.

## Planned features

- Record fertilizer use and count its cost once, when the farmer applies it.
- Answer questions about past work, spending and remaining stock.
- Ask for missing details such as quantity, unit, price or date. Reject applications that exceed available stock and explain why.
- Calculate labour costs from the number of workers and the wage per worker.
- Read out the next task from the farmer’s schedule.
- Simulate worker outreach with the farmer’s approval. The interface labels it “Simulated” and sends no calls or messages.

For advice about crops, pesticides or doses, the app directs farmers to an agriculture officer.

## Planned implementation

A single HTML and JavaScript page connects to a Python FastAPI backend. Sarvam’s `saaras:v4` transcribes speech, `sarvam-105b` selects a tool and fills in fields, and `bulbul:v3` speaks the reply. Python calculates costs and stock balances. SQLite saves each confirmed fertilizer application, stock change and expense together in one transaction.
