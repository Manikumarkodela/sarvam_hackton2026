# agrivo

agrivo is a mobile-friendly farm record app for farmers growing any crop. Farmers can speak or type in English, Telugu, Kannada, Tamil, Marathi, Bengali or Hindi, review an entry, and confirm it to update their season history, expenses and stock.

Built for the **Sarvam Year-End Hackathon 2026** (Open Initiative).

[Watch the demo](static/public/agrivo-demo.mp4) · [Supported languages](#supported-languages) · [Try a fertilizer entry](#try-a-fertilizer-entry) · [Run locally](#run-locally) · [Voice setup](#voice-setup) · [Vercel](#vercel) · [Data storage](#data-storage) · [API](#api) · [Tests](#tests)

## Demo video

[<img src="static/public/agrivo-poster.jpg" alt="Watch the 61-second agrivo demo" width="640">](static/public/agrivo-demo.mp4)

[Watch or download the 61-second demo (MP4)](static/public/agrivo-demo.mp4) · [English captions](static/public/agrivo-demo.vtt)

The demo shows six languages and walks through a fertilizer entry. Hindi is also available in the app.

## Supported languages

| Language | Name in the app | Speech locale |
| --- | --- | --- |
| English | English | `en-IN` |
| Telugu | తెలుగు | `te-IN` |
| Kannada | ಕನ್ನಡ | `kn-IN` |
| Tamil | தமிழ் | `ta-IN` |
| Marathi | मराठी | `mr-IN` |
| Bengali | বাংলা | `bn-IN` |
| Hindi | हिन्दी | `hi-IN` |

Choose a language during farm setup or switch later from the **Language** menu. On a phone, open the hamburger menu to find it. Agrivo remembers your choice in the same browser.

After setup, open **My farm**, tap the glowing circle and allow microphone access. Ask a farm question in your chosen language. Both **Voice mode** and **Ask once** use that language for speech recognition and spoken replies. Some secondary interface labels still appear in English.

## Try a fertilizer entry

1. Select **Setup now**, choose a language and crop, fill in the required farm details and press **Continue**.
2. Select **Add starting stock**. Choose **Fertilizer**, enter **Urea**, select **kg**, and enter **40 kg** at **₹28 per kg**. Select **Review**, then **Confirm**. Starting stock adds no expense.
3. Tap the glowing circle on **My farm**, choose **Type a question** in the assistant, then open **Example questions** → **Log fertilizer use**. Choose Urea, select the application date and enter **5 kg**. Select **Review**.
4. Check the proposed cost of **₹140** and remaining stock of **35 kg**. Select **Confirm** or say “yes” using **Say yes or no**. Select **Cancel** or say “no” to discard the proposal.

| Result on a new farm | Before confirmation | After confirmation |
| --- | ---: | ---: |
| Fertilizer entries in History | 0 | 1 |
| Season expenses | ₹0 | ₹140 |
| Urea remaining | 40 kg | 35 kg |

If you request more than the available stock, agrivo shows how much remains and asks for a smaller quantity.

## What else you can do

| Feature | How to use it |
| --- | --- |
| History | Review recent entries and filter by fertilizer use. |
| Expenses | Check the season total, add an expense or record labour wages using the worker count and wage per worker. |
| Farm stock | Add supplies, update prices and set low-stock alerts. |
| Tasks | Schedule work, mark it complete and ask “What is my next task?” |
| Worker invitations | Review a simulated WhatsApp invitation and record a response. The app sends no messages or calls. |

## Run locally

Use Python 3.12, Node.js 22 and npm. Run the following PowerShell commands from the repository root.

### Install

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-worker.txt
npm ci
Copy-Item .env.example .env -NoClobber
```

Set `SARVAM_API_KEY` in `.env` for speech and typed assistant questions. Keep credentials on the server. Git ignores `.env`.

### Start the development servers

Run FastAPI in one terminal.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Run Vite in a second terminal.

```powershell
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite forwards API and WebSocket requests to FastAPI. Check the backend at [localhost:8000/api/health](http://localhost:8000/api/health).

### Run a built version

Stop the development servers, build the frontend and start FastAPI. Open [localhost:8000](http://localhost:8000). Repeat the build after frontend changes.

```powershell
npm run build
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

## Voice setup

Allow microphone access on localhost or an HTTPS site. Speech and assistant requests use Sarvam API credits.

- **Ask once** in the assistant streams one question through FastAPI. The default limit is 25 seconds. **Long recording** lets you tap **Stop** when finished and defaults to 600 seconds. Set `LONG_RECORDING_SECONDS` in the server environment to adjust that limit.
- Tap the glowing circle on **My farm** to start **Voice mode** through LiveKit. Set `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` in `.env` alongside the Sarvam key. Run the worker in a separate terminal from the repository root. Sessions default to 600 seconds, configurable through `VOICE_SESSION_SECONDS`.

```powershell
.\.venv\Scripts\python.exe -m app.voice dev
```

Both modes use Sarvam **Saaras v4** for transcription, **Sarvam 105B Conversations** for tool selection and **Bulbul v3** for spoken replies. Python checks stock and calculates costs. The app uses Asia/Kolkata dates.

## Vercel

Import the repository with the **Vite** preset and the repository root as the project directory. The checked-in [Vercel configuration](vercel.json) builds the frontend into `dist` and routes `/api/*` to the FastAPI entry point in `api/index.py`.

1. Set `SARVAM_API_KEY` in the Vercel project environment. For **Voice mode**, also set `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`.
2. Deploy and open `/api/health` on the deployment domain. Expect `{"status":"ok"}`. Open **Video** in the navigation to check the demo and English captions.
3. Run the LiveKit worker separately on a long-running host with the same credentials. Restart the worker after upgrading so it registers as `agrivo`. The worker needs access to the same ledger as the API to answer farm questions.
4. **Ask once** uses a WebSocket. Enable Fluid compute for WebSocket support and keep recordings within the function duration. The current configuration limits each invocation to 60 seconds.

The website uses same-origin API requests. For a persistent farm ledger shared with the voice worker, run FastAPI and the worker on a host with a shared persistent disk. Vercel's temporary SQLite files are suitable for a demo and can disappear between requests.

## Data storage

| Location | Records |
| --- | --- |
| SQLite | Inventory, fertilizer and labour entries, associated expenses and proposals |
| Browser local storage | Farm identifier, profile, preferences, tasks, other expenses and simulated invitations |

The website uses the season ID `rabi-2026` and a separate ledger for each crop. Clearing browser storage removes the local records and the identifier used to access the ledger.

SQLite defaults to `farm.sqlite3` in the repository root. On Vercel it defaults to temporary storage under `/tmp`. Set `AGRIVO_DB` to a database file on persistent storage when hosting. Existing deployments can still use `KISANMITRA_DB`.

## API

Open [FastAPI documentation](http://localhost:8000/docs) while the backend runs. Ledger routes share the prefix `/api/farms/{farm}/{crop}/{season}`.

| Method and path | Purpose |
| --- | --- |
| `GET` on the prefix | Read inventory, history and expenses |
| `POST /opening-stock` | Add an item with category, unit, quantity and unit price |
| `POST /preview` | Preview fertilizer use with `item`, whole-unit `quantity` and `entry_date` |
| `POST /labor/preview` | Preview wages with `workers`, `wage` and `entry_date` |
| `POST /proposals/{token}/confirm` | Save the reviewed entry |
| `POST /proposals/{token}/cancel` | Discard the proposal |

For fertilizer use, `entry_date` accepts an ISO date or `today`. Use the preview response's `id` as the proposal token. Confirmation checks the current price and stock again, then writes the activity, stock deduction and expense in one transaction. Retrying confirmation avoids a duplicate charge.

## Tests

Run the Python tests with mocked Sarvam calls.

```powershell
.\.venv\Scripts\python.exe -m pytest
```

For the browser check, start the built version on port 8000 and use Playwright Chromium or set `CHROME_PATH` to an installed Chrome executable.

```powershell
node tests/ledger-browser.mjs
```

## Project structure

| Path | Responsibility |
| --- | --- |
| `static/index.html`, `static/src/` | React interface, browser storage and voice controls |
| `app/main.py` | FastAPI routes and built frontend |
| `app/sarvam.py` | Speech streaming, assistant requests and spoken replies |
| `app/voice.py`, `app/voice_token.py` | LiveKit worker and session access |
| `app/tools.py`, `app/db.py` | Ledger calculations, validation and SQLite transactions |
| `tests/` | Python tests and browser workflow check |
