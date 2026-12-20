# Smart Contacts & Voicemail App

A Contacts-first mobile & PWA application featuring full Contact CRUD, Active Number conversation tracking, automatic Spam Detection & Auto-Block, an Unwanted List with auto-reject, and an interactive **"Press 1"** caller-only voicemail system.

## Key Features
- **Contacts-First 5-Tab Architecture:**
  - **Contacts (Home):** Searchable list with full Add, Edit, and Delete (with confirmation), optional Email/Label (`Personal`, `Work`, `Other`)/Notes, and a rich **Contact Profile** sheet showing conversation stats and caller voicemails.
  - **Voicemails:** Visual Voicemail inbox with Gmail-style Star toggles, inline waveform playback (`1x` / `1.5x` / `2x`), and **Move / Save To** export (**Save to Files**, **Move to Google Drive**, **Open in Default Recorder / Audio App**).
  - **Favorites:** Dedicated view filtering starred voicemails.
  - **Blocked (Unwanted & Spam):** Manage your Unwanted List (`Unblock / Restore` anytime) and inspect auto-blocked spam & rejected call logs.
  - **Settings:** Light (White default) / Dark theme switcher, **Auto-Block Detected Spam** toggle (enabled by default), OS Notification API alerts, and voicemail timing/audio settings.
- **Active Number Detection:** Tracks answered calls, missed calls, and recorded voicemails per phone number (`Active • N conversations`, `First-time caller`, `Missed Nx`) on Contacts, Contact Profiles, and Incoming Call overlays.
- **Auto-Detect & Auto-Block Spam + Unwanted List:**
  - Numbers on the **Unwanted List** are immediately rejected without ringing or triggering voicemail (`"Call Rejected: [Name/Number] is on your Unwanted List."`).
  - Incoming callers matching spam signals (community spam numbers, suspicious prefixes, repeated/sequential digits, spam caller keywords, or high unanswered-to-answered ratio) are automatically blocked before ringing when **Auto-Block Detected Spam** is enabled, triggering both an in-app slide-down banner and a browser/OS notification (`"Blocked Spam Call: [Name/Number] has been automatically blocked."`).
- **3-Prompt "Press 1" Voicemail Flow & Quotas:**
  - Normal unanswered calls play *"The person you are calling is unavailable. If you would like to leave a message, press 1."* up to 3 times at `0s`, `10s`, and `20s`.
  - Pressing `1` (on-screen keypad or keyboard) stops the prompt immediately, sounds a beep, and records **only** the caller's audio.
  - Enforces **2 messages max per caller ID** and **10 messages max total mailbox capacity**.

## Local PC Testing
1. Start the local server in PowerShell:
   ```powershell
   powershell -ExecutionPolicy Bypass -File "C:\Users\Iraba\.gemini\antigravity\scratch\iphone-voicemail-app\serve.ps1"
   ```
2. Open `http://localhost:8080` in Chrome or Microsoft Edge.
3. Use the **Caller Simulator** panel to test:
   - **Trigger Incoming Call** / **Instant Missed Call → Press 1 Prompt**
   - **+1 Active Call** (increments conversation count for the selected contact)
   - **Test Spam Call** (triggers Spam Detection & Auto-Block from `+1 (800) 555-9999`)
   - **Call #** custom number input (test any new number or Unwanted-listed number)

## Opening & Installing on Android (iQOO Z9 5G)
Android Chrome requires a secure origin (`http://localhost` or `https://`) for microphone capture (`getUserMedia`), OS notifications, Web Share file export, and PWA installation:

1. Enable **USB Debugging** on your iQOO Z9 5G and connect it to your PC.
2. Start `serve.ps1` on your PC (`http://localhost:8080`).
3. Forward port `8080` over USB:
   ```powershell
   adb reverse tcp:8080 tcp:8080
   ```
4. Open Chrome on your iQOO Z9 5G and go to `http://localhost:8080`.
5. Grant Microphone & Notification permissions when prompted, then tap Chrome's menu (**⋮**) → **Add to Home screen / Install app** to install the PWA.
