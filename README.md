# AudioBooth

Mobile-first web app for **recording**, **transcribing**, and **organizing** audio. Built with JavaScript, HTML, CSS, Node.js, Express, and SQLite.

## What it does

- Record audio from the device microphone (mobile-friendly UI)
- Live **speech-to-text** transcription in the browser (Web Speech API)
- **Auto-tagging** from transcript keywords (plus manual tags for admins)
- Library search by title, transcript, or tag
- Playback forced to **both stereo channels** even when the take is mono
- Admin login for theme switching, stats, and deletes
- Light / dark themes, designed so more themes are easy to add

## Strategy notes (please confirm)

These defaults match your stack and goals. **Say if you want any of them changed:**

1. **Speech-to-text, not text-to-speech**  
   “Transcription” of recordings is speech→text. The app uses the browser Web Speech API for live STT. Server-side STT is stubbed so you can plug in Whisper or a cloud API later without rewriting routes.

2. **Who can record**  
   Anyone on the device can create recordings (rate-limited). Admin is required for theme changes, deletes, and protected mutations. If you want private multi-user accounts instead of a single admin, that is a larger auth change.

3. **Processing sketch**  
   The original `AudioBooth.pde` kiosk sketch is left in the repo as legacy reference. The web app is the supported product. We can move the sketch to `legacy/` or remove it on request.

4. **Possible upgrades** (not required for v1)  
   - Local Whisper for offline/server STT  
   - Postgres instead of SQLite if you expect concurrent multi-device writes  
   - Object storage (S3) instead of local disk for uploads behind multiple app instances  

## Quick start (development)

```bash
# Requirements: Node.js 18+
cp .env.example .env
# Edit .env — set ADMIN_PASSWORD and SESSION_SECRET at minimum

npm install
npm run init-db          # optional; also runs automatically on server start
npm start                # http://localhost:3000
```

Default admin (from `.env` / `.env.example` on first migrate):

- Username: `admin`
- Password: `change-this-password` → **change this before any shared deploy**

### Useful scripts

| Script | Purpose |
|--------|---------|
| `npm start` | Run the server |
| `npm run dev` | Run with `--watch` (Node 18+) |
| `npm run init-db` | Create/migrate SQLite schema + seed admin |
| `npm test` | Unit tests |

## Using the app

1. Open the site on a phone or desktop (HTTPS or `localhost` required for mic access).
2. **Record** — grant microphone permission, tap the record button, speak. A live transcript appears when the browser supports Web Speech API (best in Chromium).
3. Add an optional title, edit the transcript, then **Save**.
4. **Library** — search, filter by tag, play clips (stereo upmix).
5. **Admin** — sign in to switch light/dark theme, view stats, delete recordings.

## Project layout

```
src/
  server.js              Entry point
  app.js                 Express app wiring
  config/                Env-based configuration
  db/                    SQLite connection + migrations
  middleware/            Security, auth, errors
  modules/               Feature modules (add new ones here)
    recordings/
    transcription/       STT save + provider plug-in point
    tagging/             Auto + manual tags
    themes/              Theme registry + admin API
    admin/               Login / session / stats
  utils/
public/                  Mobile-first frontend (static)
  css/themes/            Per-theme CSS variable files
  js/                    Modular browser code
test/
docs/DEPLOY.md           Production deployment guide
data/                    DB + uploads (gitignored contents)
```

### Adding a feature module

1. Create `src/modules/<name>/` with `index.js` exporting `{ name, router, init? }`.
2. Register it in `src/modules/registry.js`.
3. Keep business logic in `service.js` so routes stay thin.

### Adding a theme

1. Add `public/css/themes/<id>.css` with a `[data-theme='<id>'] { ... }` variable block.
2. `@import` it from `public/css/themes.css`.
3. Register `{ id, label, description }` in `src/modules/themes/service.js` (`THEMES` array).

### Adding a transcription provider

1. Implement `src/modules/transcription/providers/<name>.js` with `{ name, transcribe(filePath, options) }`.
2. Register it in `providers/index.js`.
3. Set `TRANSCRIPTION_PROVIDER=<name>` in the environment.

## Security practices

- Helmet CSP, rate limits on API / login / upload
- HttpOnly + SameSite session cookies; CSRF token for cookie-authenticated writes
- bcrypt password hashes; parameterized SQL (better-sqlite3)
- Upload MIME/extension allowlists, size limit, UUID filenames (no user path control)
- Path traversal checks when serving audio
- HTML escaped in the library UI; JSON APIs do not reflect raw HTML
- Secrets via `.env` (never commit `.env`)

## Stereo playback

`public/js/stereoPlayer.js` routes each `<audio>` element through the Web Audio API and sends the same (downmixed) signal to left and right outputs so mono booth recordings are heard in both ears.

## Documentation

- [Deploy to production](docs/DEPLOY.md)
- [Maintainer notes](docs/MAINTAINING.md)

## License

MIT
