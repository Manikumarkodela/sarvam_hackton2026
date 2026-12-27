# agrivo

agrivo helps farmers record fieldwork and check expenses, fertilizer stock and upcoming tasks by speaking or typing. The mobile-friendly website supports English and Telugu and is designed for farmers growing any crop.

Built for the **Sarvam Year-End Hackathon 2026** (Open Initiative).

## Try the assistant

Select **Setup now**, choose a crop and a language, then press **Continue**. New farms start with no entries, zero expenses, no stock and no tasks. Tap the microphone to speak or **Type** to enter a question.

### Record a fertilizer application

1. Select **Add starting stock**, enter the actual quantity and price per kg, then review and confirm.
2. Open **Type**, expand **Example questions**, and select **Log urea use**. For example, if you have 40 kg at Rs 28 per kg, entering 5 kg and selecting **Review** shows a cost of Rs 140 and 35 kg remaining.
3. Select **Confirm** to add the application to History, update stock and increase the season’s expenses by ₹140. Select **Cancel** to leave all three unchanged.

If the requested quantity exceeds available stock, the assistant explains how much is available and asks for a smaller quantity.

## What you can do today

- **History** shows recent fieldwork and lets you filter by fertilizer use.
- **Expenses** shows the season total and individual costs.
- **Tasks** lets you add work to the schedule and mark it complete.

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
