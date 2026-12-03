# Family Arena

Word Duel, Trivia (General + Family), Tile Kingdom and Family Chat — one app for the whole family.
Hosted on GitHub Pages; family data lives in a Google Sheet on the family's own Google Drive.

## One-time setup (Google account sm466991234@gmail.com)

1. Create a new Google Sheet in Drive and name it **Family Arena Data**.
2. In the sheet: **Extensions → Apps Script**. Delete the sample code and paste everything from `backend/Code.gs`. Save.
3. **Project Settings** (gear icon) → **Script properties** → **Add script property**
   - Property: `FAMILY_CODE`  Value: your family's join code (e.g. `MADALA-2026`). Keep it in the family.
4. **Deploy → New deployment** → type **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, allow access, and copy the **Web app URL** (ends in `/exec`).
5. The URL goes into `index.html` (`CFG.api`).

## Joining on each phone

1. Open the app link in Safari.
2. Enter the family code, then pick or add your player (name, avatar, colour).
3. Share → **Add to Home Screen**. Open it from the home screen; enter the code once more there (iPhone keeps home-screen apps separate from Safari).

## How sync works

Every change is a row in the `kv` sheet (key, JSON value, time). Phones send their own changes and fetch anything newer every ~12 seconds and whenever the app is opened or a tab is switched. Kingdom moves use a version check, so two phones can't both play the same turn.

Don't edit the `kv` sheet by hand.

## Updating the backend

After changing `Code.gs`: **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same.
