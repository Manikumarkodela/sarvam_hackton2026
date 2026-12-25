# KisanMitra AI

KisanMitra AI is a multilingual voice farm record for farmers growing any crop. A farmer describes work in their preferred language, checks what the app heard and confirms the entry. The app then updates the season’s records, expenses and stock.

Built for the Sarvam Year-End Hackathon 2026 (Open Initiative). The React, Tailwind and shadcn/ui prototype opens in English. Select **తెలుగు** to switch to Telugu. Farm records are sample data held in the current tab. Reloading resets them.

The microphone uses browser speech recognition where supported. The keyboard opens the same assistant. Try asking “నా ఖర్చు ఎంత?” or select the urea entry option to review a fertilizer application. FastAPI calculates the proposed cost and checks stock. The Sarvam and SQLite workflows below are planned.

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

## Planned architecture

```mermaid
flowchart TD
    A["Phone browser · crop, language and voice"] --> B["FastAPI · app/main.py"]
    B --> C["Saaras v4 · transcribe speech"]
    C --> D["Sarvam 105B · select tool and extract fields"]
    D --> E{"Python · validate request"}
    E -->|Question| F["Read from SQLite"]
    E -->|Missing details or insufficient stock| G["Ask for details or explain refusal"]
    E -->|Valid entry| H["Calculate cost and read back proposal"]
    H --> P["Bulbul v3 · play proposal in browser"]
    P --> I{"Farmer confirms?"}
    I -->|No| J["Discard proposal"]
    I -->|Yes| K["SQLite · recheck stock and commit changes"]
    F --> L["Bulbul v3 · speak reply"]
    G --> L
    J --> L
    K -->|Stock changed| G
    K -->|Saved| L
    L --> A
```

The browser displays the transcript and plays the reply in the selected language. For a fertilizer entry, Python calculates the cost and SQLite records the activity, deducts stock and adds the expense in one transaction. A query or cancellation leaves the records untouched.

## Run the app on Windows

**Already set up?** Open [KisanMitra AI](http://127.0.0.1:8000/). If the page doesn’t load, open PowerShell in the project folder and run:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app
```

Keep PowerShell open while you use the app. Press **Ctrl+C** to stop it.

### First time on this computer

Install Python 3.12 and Node.js 22. Open PowerShell in the project folder and run these commands once, one line at a time.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm ci
npm run build
```

Now run the start command above. The prototype works without a Sarvam key.

### Editing the app

Keep the server running and enter `npm run dev` in a second PowerShell window. Open the address it prints to see frontend changes as you edit. Run `npm run build` to update the version served on port 8000.

Run `.\.venv\Scripts\python.exe -m pytest` to check the backend.
