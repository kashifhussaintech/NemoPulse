# NemoPulse

**Can I buy ₹3,500 headphones today without missing rent?** Open the seeded ledger, choose **Plan** and switch between 30 and 60 days. The monthly total alone hides a ₹1,400 shortfall on day 9. Waiting until day 12 protects the scheduled payments. Delay payroll seven days and the decision moves to day 19.

NemoPulse is an Android-first Expo app for the Humanity Founders / Nemo AI hackathon. Its core works locally. No account, external AI key or API URL is required for the demo. The optional server stores encrypted backups and exposes independent parsing, chat, leak and simulation endpoints.

**Android release 1.1.1** · Download the signed APK separately. See [release checks](verification/Android-release.md) for the exact device coverage and build details. The updated tab labels are Home, Ledger, Plan, Leaks and Coach.

## Judge walkthrough

1. Home opens with sample data. Tap the settings icon to restore the demo, switch to a personal plan or review privacy settings. Save a backup before replacing entries. Reset Data clears local snapshots as well.
2. Tap **Speak → Start recording**, say “Spent one hundred and eighty on chai”, check the transcript and tap **Review note**. Save the ₹180 entry. **Add** opens manual entry and **Scan** offers the camera or gallery.
3. Copy [Statement.pdf](demo/Statement.pdf) to Downloads. Choose **Import → Choose PDF**. Review four rows, tap any row to edit it and import three unique entries. Tap a saved entry in Ledger to change or delete it.
4. **Leaks** flags a ₹150 increase at StreamBox, a recurring CloudKeep charge and a possible duplicate Metro payment. Draft an email for review or set a weekly reminder.
5. In **Plan**, compare a ₹3,500 purchase with waiting for income. Try a ₹500 reserve, a one-week pay delay or a repair. **Why?** expands the arithmetic. Reset restores the example without changing the ledger.
6. In **Coach**, ask “What are my bills?” or “Can I afford 3500?”. Use **Budgets** for category limits and **Goal** for the savings plan. The coach runs without a paid model or API token.
7. Use [the recording script](demo/Demo-Script.md) and [closing card](demo/Closing.png).

## What the comparison shows

| Typical tracker question | NemoPulse response |
| --- | --- |
| What is my balance? | Compare the current balance with the lowest scheduled balance and its date. |
| Can I afford it? | Check buying today, skipping it or waiting until a qualifying payday with a personal reserve. |
| What could go wrong? | Delay future pay by one week, add a 2,000-unit repair or combine both. |
| What changed? | Review repeat charges, price hikes, duplicate payments and category spikes with editable action drafts. |
| Where did this number come from? | Expand Why? for underlying amounts and score components. |
| Can I still use it offline? | Capture, review, edit, forecast, score and create a device snapshot locally. |

Public feature research used the READMEs of [NemoFinanceTracker](https://github.com/ruthikx/NemoFinanceTracker), [Pavithra8805](https://github.com/Pavithra8805/nemo-ai), [Akshita475](https://github.com/Akshita475/nemo-ai), [dhruv3140](https://github.com/dhruv3140/nemo-ai) and [omkarwarik02](https://github.com/omkarwarik02/nemo). These describe overlapping features including local storage, affordability, budgets and voice. The comparison is illustrative. It is not a ranking or a claim of exclusive features. No participant APK was run.

## Build the Android APK

Unzip and open a terminal inside the extracted nemopulse directory. Use Node 22 LTS or Node 24 and npm. The lockfile is included. Install mobile dependencies once.

~~~sh
cd apps/mobile
npm ci
cd ../..
~~~

Run the requested preview sequence from the project root.

~~~sh
cd apps/mobile
npm install -g eas-cli
eas login
eas build -p android --profile preview
~~~

On the first run, link or create the Expo project under your own account when prompted. Allow EAS to create an Android keystore for a new app or use the existing signing key for an update. Keep signing credentials private. Download the APK from the completed EAS build and install it on a test phone. From apps/mobile use the second profile with the following command.

~~~sh
eas build -p android --profile production
~~~

Both profiles in [eas.json](apps/mobile/eas.json) explicitly select APK. The Android package is com.nemopulse.finance. Check package ownership before a store release. See [Expo APK guidance](https://docs.expo.dev/build-reference/apk/). EAS requires internet and authentication. Set any optional environment variable in the EAS build environment before building.

### Local development and reproducible checks

From apps/mobile, with an Android SDK, JDK and emulator or connected Android device for the final command, run the following.

~~~sh
npm ci
npm test
npx tsc --noEmit
npx expo-doctor
npx expo export --platform android
npx expo run:android
~~~

Use npm start for subsequent Metro sessions. Expo Go lacks the bundled native recognition module. Rebuild after changing Kotlin or native dependencies. Install new Expo and React Native modules with npx expo install. Android prebuild creates a generated android/ directory. Preserve modules/capture/android, which is source code.

The Android export is under release/android-export. The export contains JS bytecode and Metro assets. A native APK build additionally packages the speech archive, Kotlin code, Android libraries, resources and signing metadata.

## Architecture

| Location | Responsibility |
| --- | --- |
| apps/mobile/app | Expo Router, root error recovery, monthly plan and five tabs |
| apps/mobile/src/db | Seed and blank ledger, validation, encrypted repository, guarded writes and reset |
| apps/mobile/src/engine | Pure TypeScript calendar math, transaction parsing, forecasting, signals, health and intent-based chat |
| apps/mobile/modules/capture | Android audio recording and Vosk, bundled ML Kit Latin OCR and PDFBox text extraction |
| apps/mobile/src/services | Native capture bridge, Expo notifications and opt-in sync with timeout and local fallback |
| apps/api | FastAPI, Python mirror, SQLite development store and PostgreSQL schema |
| verification | Logs for automated checks and release boundaries |

**Data model.** Amounts use integer minor units. Display uses a single ledger currency, INR by default, plus USD, EUR and GBP. Currency switching changes formatting without foreign exchange conversion. Opening balance precedes all recorded transactions. Posted credits minus debits determine today's balance. An expected income is separate from a posted credit. Pay, bills and goal transfers are calendar assumptions for tomorrow onward. Log actual payments yourself. A monthly day beyond month-end becomes the last day of that month. Each transfer stops at the remaining goal amount.

**Forecast.** For every day compute previous balance plus pay minus bills, repair and savings. Deduct the hypothetical purchase on day zero. The lowest no-purchase balance less the reserve, floored at zero, sets today's price ceiling. The wait option tests the entire horizon before and after buying on each payday. If skipping the purchase already breaches the reserve, a later purchase cannot fix that gap. Recurring candidates are not automatically bills. Add confirmed renewals to the plan. Discretionary spending and intraday ordering are excluded. This is a scenario estimate.

**Score.** Clamp each fraction to 0–1 and round each part to the nearest point. Missing denominators earn zero. Monthly values use the device calendar.

| Weight | Fraction |
| --- | --- |
| 35 | Monthly net divided by 20% of monthly inflow |
| 30 | Current balance divided by three times the larger of monthly outflow or planned bills |
| 20 | Number of caps met divided by all positive caps |
| 15 | One minus the sum of latest recurring candidate amounts divided by 10% of monthly inflow |

**Detection.** Look back 100 days and surface activity within 35 days. Repeat candidates have a 25–35 day interval or at least three recent charges of at most 500 currency units each. A higher latest charge indicates a possible price hike. The spike check compares the last category payment to twice the mean of at least three earlier payments. Matching normalised merchant, day, direction and amount produce a duplicate fingerprint. These are review prompts, not verified fraud or subscription status.

**Capture boundaries.** The included [Indian English Vosk model](https://alphacephei.com/vosk/models) is licensed under Apache 2.0. Its unmodified archive, attribution, hash and license are under modules/capture. It expands on first use. Speak for up to seven seconds. Indian English transcription and a limited English/Hinglish parser can miss words. Recognition is followed by editable review. ML Kit scans Latin text in selected images and looks for labelled totals. The PDF parser accepts unlocked text statements up to 8 MB, 25 pages, 400,000 characters and 200 matching rows. Use one transaction per line, such as “18/12/2026 Metro ticket 50.00 DR” or “2026-12-18 Refund 80.00 CR”. It also accepts optional trailing decimal balances. Unknown lines may be skipped. Check against the original statement. Scanned PDFs and arbitrary bank-specific layouts are unsupported. Rule confidence measures heuristic matches, not a calibrated probability. Copilot is deterministic and does not use a hosted LLM.

## Optional API

From the project root, use Python 3.12 and run the following.

~~~sh
cd apps/api
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest -v
python -m uvicorn main:app --host 127.0.0.1 --port 8000
~~~

On Windows PowerShell activate with .\\.venv\\Scripts\\Activate.ps1 instead of source. Open [local API docs](http://127.0.0.1:8000/docs). The API uses vault.sqlite unless DATABASE_URL is set. To use PostgreSQL set that variable server-side and apply the schema once.

~~~sh
psql "$DATABASE_URL" -f schema.sql
~~~

| Method and route | Input and result |
| --- | --- |
| GET /health | Service status |
| POST /parse/voice | JSON text and optional today date to draft rows |
| POST /parse/pdf | Multipart file to draft rows |
| POST /simulate | Ledger, today, cost, horizon, delay, shock and reserve to daily points |
| POST /leaks | Ledger and today to review signals |
| POST /chat | Ledger, today and question to balance, recurring charges or purchase evidence |
| POST /sync | Send id and payload to create an immutable snapshot or id alone to fetch it |

The fixture in apps/api/fixture.json shows the schema and expected outputs. Regenerate it from apps/mobile using node --import tsx tests/fixture.ts after deliberately changing engine rules.

## Privacy and release checklist

The phone encrypts the active ledger with TweetNaCl secretbox and a random 32-byte key held in Expo SecureStore. Each write uses a fresh 24-byte nonce. AsyncStorage contains encrypted data. Screen access follows the unlocked device. Notifications use generic text. Treat screenshots and clipboard contents as sensitive. Clearing the app can permanently remove local data.

Each backup has a new random 64-hex-character code. This is the decryption key. Save it privately. A SHA-256 digest locates the snapshot. Only the digest and encrypted envelope go to /sync when Device + cloud is chosen and EXPO_PUBLIC_API_URL points to an HTTPS service. The default device mode is local. A failed upload leaves a local snapshot and reports the failure. There is no automatic retry or background merge. A restore checks the device first and then the chosen remote. If a code is lost it cannot be recovered. Reset Data leaves remote copies intact.

The mobile app never invokes the optional plaintext parsing or chat endpoints. Operators should keep them private. The included server is a development reference. Before internet exposure, provision TLS, access control, request and rate limits, isolated PDF processing, retention and deletion rules, and database monitoring. Avoid logging request bodies. Test recovery with synthetic data before using personal finances.

**Before submission**

- Install the EAS APK on a physical Android phone and cold-start in airplane mode. Verify the first model expansion, speech accuracy, denied permissions and manual fallback.
- Import the sample, test a receipt and a UPI screenshot, edit an entry, restart and confirm persistence. Confirm caps and a weekly reminder. Refreshing bill alerts replaces existing scheduled reminders.
- Check the purchase example, then restore a device backup and test an invalid code. Verify an independent device with a configured server before claiming cloud sync.
- Record the 2:30 demonstration. Use only synthetic entries. Submit the signed APK and recording through the organiser’s verified channel.
