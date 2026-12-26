# agrivo

agrivo helps farmers record fieldwork and check expenses, fertilizer stock and upcoming tasks by speaking or typing. The mobile-friendly website supports English and Telugu and is designed for farmers growing any crop.

Built for the **Sarvam Year-End Hackathon 2026** (Open Initiative).

## Try the assistant

The app opens in English. Open **Languages** to switch between English and Telugu. Use **Set up now** to choose a crop and open the assistant. Tap the microphone to speak or the keyboard icon to type. Try asking “How much did I spend?” or “What is my next task?”

The prototype uses sample records in the current browser tab. Reloading the page resets all changes.

### Record a fertilizer application

1. Open the assistant and select **Log urea use**.
2. Enter **5 kg** and select **Review**. The sample farm starts with 40 kg of urea at ₹28 per kg. The assistant shows a cost of ₹140 and 35 kg remaining.
3. Select **Confirm** to add the application to Farm memory, update stock and increase the season’s expenses by ₹140. Select **Cancel** to leave all three unchanged.

If the requested quantity exceeds available stock, the assistant explains how much is available and asks for a smaller quantity.

## What you can do today

- **Farm memory** shows recent fieldwork and lets you filter by fertilizer use.
- **Expenses** shows the season total and individual costs.
- **Tasks** lets you add work to the schedule and mark it complete.
- **Workers** lets you approve a simulated invitation. The app sends no messages or calls.

## How it works

The React interface uses Tailwind CSS and shadcn/ui. Speech recognition and spoken replies depend on browser support. The assistant matches common questions and sends fertilizer quantities to FastAPI at `POST /api/preview`. Python checks stock and calculates the cost before the farmer confirms the entry.

## Planned Sarvam and SQLite integration

The next phase will use Sarvam for speech and request interpretation, and SQLite for permanent farm records. Planned features include asking for missing details and calculating labour costs from worker counts and wages.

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

The planned SQLite transaction will save the activity, stock deduction and expense together after confirmation.

## Run the app on Windows

### First-time setup

Install Python 3.12 and Node.js 22. Open PowerShell in the project folder and run these commands once, one line at a time. The prototype works without a Sarvam key.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-worker.txt
npm ci
npm run build
```

### Start the app

Run this command in PowerShell from the project folder.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app
```

Open [agrivo](http://127.0.0.1:8000/) in your browser. Keep PowerShell open while you use the app. Press **Ctrl+C** to stop it.

### Editing the app

Keep the server running and enter `npm run dev` in a second PowerShell window. Open the address it prints to see frontend changes as you edit. Run `npm run build` to update the version served on port 8000.

Run `.\.venv\Scripts\python.exe -m pytest` to check the backend.
