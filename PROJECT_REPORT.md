# agrivo project report

**28 December 2026 · Sarvam Year-End Hackathon 2026 · Open Initiative**

agrivo helps a farmer record fieldwork by speaking or typing in English or Telugu. The farmer reviews the proposed entry before saving it. A confirmed fertilizer application updates the season history, expense total and remaining stock together.

The core ledger, labour expenses, scheduled tasks and simulated worker invitations are implemented. The next priority is to verify the complete voice workflow on a phone, including what happens when the farmer says “no” or leaves out a price or date.

## 1. What I changed

I committed the frontend redesign as `240588e` on **`new_frontend`**. The current checkout is **`main`** at `593c94a`. The redesign has yet to be merged into main. The ledger and assistant features described below were already in the project.

1. Kept the agrivo name and original logo. Replaced the landing layout with a photo-free background, translucent surfaces and a prominent microphone.
2. Made **Tap to speak** start a voice session for a configured farm. For a first visit, the same button opens setup and starts the session after the farmer selects **Continue**.
3. Added a blue animated orb inside the voice dialog so the farmer can see the active session while reading the transcript. The interface respects reduced-motion preferences.
4. Moved the interactive fertilizer example above the feature list and adjusted the layout for short landscape screens.
5. Built the frontend, ran the Python tests and checked the interaction in Chrome using a mocked voice connection.

The redesign touched `Landing.jsx`, `Assistant.jsx`, `VoiceOrb.jsx`, `main.jsx` and `style.css` under `static/src/`. The [editable voice states diagram](https://www.figma.com/board/tLYBmP8qiPIonKrVvyvMoD) shows the intended flow.

## 2. How a farmer uses agrivo

### Record fertilizer use

1. **Set up the farm.** Choose English or Telugu and select Chilli, Rice, Cotton or Maize. Enter the farmer’s name, phone number, field name and area. A new farm starts with an empty ledger.
2. **Enter starting stock.** Choose **Add starting stock**, select Fertilizer and enter Urea, 40 kg and ₹28 per kg. Review and confirm. This establishes inventory without adding an expense.
3. **Describe the work.** Tap the microphone or use **Type** and enter “I used 5 kg of urea today.” The assistant shows the transcript and identifies the product and quantity.
4. **Review the proposal.** Check the date, product, unit, quantity, price, cost and remaining stock. The calculation is 5 × ₹28 = ₹140. The remaining quantity is 40 − 5 = 35 kg.
5. **Decide.** Select **Confirm** to save the entry or **Cancel** to discard it. The standard assistant also handles explicit agreement or refusal through its intent route. The live voice worker currently directs the farmer to the screen.
6. **Check the result.** History shows the application, Expenses increases by ₹140 and Farm stock shows 35 kg. If the farmer cancels, the original 40 kg and expense total stay intact.
7. **Check the stock limit.** After confirming the example, try using 36 kg. The assistant should explain that only 35 kg is available. The server checks stock again at confirmation to handle changes since the preview.

The landing page’s **Confirm example** button demonstrates this calculation using sample values. It does not write to the farm ledger.

### Other workflows

| Farmer request | Current behavior |
| --- | --- |
| “What did I do recently?” | The standard assistant summarizes the two latest entries. History provides the longer list and a fertilizer filter. |
| “How much have I spent?” | The dashboard adds ledger expenses and other payments saved in this browser. |
| “How much urea is left?” | The assistant looks up the named product and reports the quantity and unit. |
| “I used urea today.” | The assistant asks for the quantity. If the product is missing from stock, the farmer needs to enter starting stock first. |
| “I paid four workers ₹500 each today.” | Review the date, worker count and wage. Confirmation records ₹2,000 in labour expenses. |
| “Schedule weeding tomorrow.” | Review the task and date, then save. The farmer can ask what is due next and mark work complete. |
| “Invite Ravi for weeding.” | Review a message marked **Simulated · WhatsApp**. Save the invitation and choose a simulated response. No message or call is sent. |
| “How much fertilizer should I apply?” | The assistant is instructed to refer the farmer to an agriculture officer. |

## 3. What is in the project

| Area | Files and responsibilities |
| --- | --- |
| Website | `static/index.html` loads the React application. `static/src/main.jsx` manages setup, crop selection, dashboard, history, expenses and tasks. Vite builds the site into `dist/`. |
| Farm forms | `OpeningStock.jsx` handles starting inventory. `EntryForm.jsx` handles labour, other expenses and tasks. `Invitation.jsx` handles simulated outreach. |
| Assistant | `Assistant.jsx` handles questions, transcripts and review. `voice.js` connects the live voice session. `data.js` and `ledger.js` handle dates, crops and farm record identifiers. |
| API | `app/main.py` exposes health, ledger, preview and decision routes. `app/tools.py` calculates costs and validates stock. `app/db.py` defines the SQLite schema and transactions. |
| Speech and language | `app/sarvam.py` handles transcription, intent selection and speech playback. `app/voice_token.py` issues room tokens. `app/voice.py` runs the LiveKit worker. |
| Deployment and testing | `vite.config.js`, `vercel.json`, `api/index.py`, the requirements files and `package.json` define the build and runtime. `tests/` contains Python tests and a separate browser script. |

### How a request travels through the app

1. The browser sends speech or text. The standard assistant uses the selected language for Sarvam transcription and playback. Automatic streaming defaults to 25 seconds. Manual streaming has a separate configurable limit.
2. The code uses `saaras:v4` for speech recognition, `sarvam-105b-conversations` for tool selection and `bulbul:v3` for speech output. The live microphone session also needs a running LiveKit worker.
3. Python checks the submitted values and calculates the cost. The API stores a pending proposal for review. A pending proposal has no effect on the activity history, stock or spending.
4. On confirmation, SQLite takes a write lock, rechecks stock and price, and commits the activity, stock deduction and expense in one transaction. Repeated confirmation of the same proposal does not charge the farmer twice.
5. The browser refreshes the ledger and displays the result. Dates use Asia/Kolkata.

### Where records live

| Storage | Contents | Practical effect |
| --- | --- | --- |
| SQLite | Farm, crop and season identifiers, inventory, proposals, activities, fertilizer expenses and labour expenses | The default local database is `farm.sqlite3`. The app uses `rabi-2026` as the season identifier. |
| Browser local storage | Farm ID, profile, language, crop, tasks, invitations, simulated responses and other expenses | Clearing browser data can remove the link to the ledger. A different phone can show a different schedule and expense total. |
| Vercel temporary storage | Default SQLite location under `/tmp` when running on Vercel | Records can disappear between instances or restarts. Persistent hosting needs a durable database location shared by the API and voice worker. |

## 4. What was verified

| Check | Result |
| --- | --- |
| Production build | Passed on `new_frontend`. |
| Python suite | All 27 tests passed on the redesign and again on the current main checkout with local edits. Coverage includes cancellation, duplicate confirmation, stock limits, price changes, transaction rollback, wages, speech routing and voice tokens. |
| Chrome checks | Checked 375 × 812, 812 × 375 and 1440 × 900 layouts. Verified setup, the blue listening state and ending a mocked voice session. |
| Still to verify | Real phone microphone and speaker, English and Telugu conversations, the full browser regression script, and persistence on the intended deployment. |

The current workspace has local changes to `README.md` and `app/main.py`. Repeat the checks against the exact submission revision.

## 5. What to implement next

Complete the fertilizer workflow before moving to lower-priority features. The first three steps are the most important for the hackathon demo.

1. **Finish voice confirmation.** Connect spoken yes and no in the live worker to the same pending proposal as the on-screen buttons. Test ambiguous replies, cancellation and repeated confirmation. A refusal must leave history, stock and spending intact.
2. **Ask for missing details.** The assistant already asks for quantity. Add a direct price question when no stored price exists, and a date question when the farmer omits the date. The current fertilizer preview sends `today` automatically. Test an entry for yesterday and a missing-price conversation in both languages.
3. **Verify the selected language.** The live worker currently detects speech language and starts playback in English. Pass the selected language into the session and test English and Telugu with the same farm. Confirm that the farmer hears the proposed cost, remaining stock and final result.
4. **Verify the submission build.** Review the local changes, choose the submission branch and integrate the redesign if approved. Rebuild from that checkout. Run the browser script and repeat the complete fertilizer example on a phone over HTTPS.
5. **Make records durable.** Use persistent storage shared by the API and worker. Move tasks, invitations and other expenses into the farm ledger, migrate browser data and provide a way to recover access from another device. Verify the same total after restarting the server.
6. **Extend crop and season selection.** Add a custom crop option and a farmer-selected season. Verify that switching fields or seasons keeps records separate. Add a reviewed stock replenishment workflow so a farmer can restock an existing product without double-counting expenses.
7. **Resolve the frontend requirement.** The project brief specifies plain HTML and JavaScript. The existing implementation uses React, Vite and Tailwind. Agree on whether to retain the current implementation or migrate it after the feature freeze.

Keep worker outreach simulated. Live calls, weather, pesticide advice and dosage recommendations are outside the project scope.

## 6. Run and review on Windows

1. Open PowerShell in the repository. Check the active branch with `git branch --show-current` and review local changes with `git status --short`.
2. Install the existing dependencies in a virtual environment.

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements-worker.txt
   npm ci
   ```

3. Configure `SARVAM_API_KEY` privately. For the live worker, make `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` and `SARVAM_API_KEY` available to the relevant processes. Keep secrets out of Git.
4. Start each process in a separate terminal.

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```

   ```powershell
   npm run dev
   ```

   ```powershell
   .\.venv\Scripts\python.exe -m app.voice dev
   ```

5. Open `http://localhost:5173` and follow the fertilizer example in section 2. Check `http://localhost:8000/api/health` if the API is unavailable.
6. Run the tests and production build. With FastAPI serving the built site on port 8000 and Playwright Chromium available, run the browser script against a test database.

   ```powershell
   .\.venv\Scripts\python.exe -m pytest -q
   npm run build
   node tests/ledger-browser.mjs
   ```

## 7. Hackathon handoff

The project brief sets the feature freeze for the night of **28 December**. Use 29 December for verification, recording the demo and checking the submission. Submit before **00:00 IST on 30 December 2026**, the midnight immediately after 29 December.

For the demo, show the starting stock, speak the fertilizer entry, review the calculation, confirm it and open History, Expenses and Farm stock. Finish by showing that cancellation or an excessive quantity leaves the saved values intact.
