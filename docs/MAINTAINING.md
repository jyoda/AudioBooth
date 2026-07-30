# Maintaining AudioBooth

Short guide for day-to-day changes without unraveling the app.

## Principles

- **One feature ≈ one module** under `src/modules/`
- Routes stay thin; put logic in `service.js`
- Frontend mirrors that: `public/js/<feature>.js`
- Prefer extending registries (themes, transcription providers) over editing core `app.js`

## Common tasks

### Change the default admin password

If the admin already exists, migration will not overwrite it. Reset in SQLite:

```bash
node -e "
const bcrypt=require('bcryptjs');
const {getDb}=require('./src/db/connection');
const hash=bcrypt.hashSync('new-strong-password',12);
getDb().prepare('UPDATE admins SET password_hash=? WHERE username=?')
  .run(hash,'admin');
console.log('updated');
"
```

Or delete the admin row and re-run `npm run init-db` with `ADMIN_PASSWORD` set.

### Raise upload size limit

Set `MAX_UPLOAD_BYTES` in `.env` and ensure the reverse proxy `client_max_body_size` (Nginx) allows the same.

### Tune auto-tags

Edit stopwords / ranking in `src/modules/tagging/extractors/keywords.js`.  
To use a different algorithm, add another extractor and call it from `tagging/service.js`’s `autoTagRecording`.

### Wire server-side Whisper later

1. Add `providers/whisper.js` that shells out or calls an HTTP microservice
2. Register in `providers/index.js`
3. `TRANSCRIPTION_PROVIDER=whisper`
4. Admin (or a worker) can `POST /api/transcription/:id/run`

Keep the browser STT path for low-latency live captions.

### Frontend copy / layout

- Structure: `public/index.html`
- Visual tokens: `public/css/themes/*.css`
- Shared layout: `public/css/main.css`

Avoid hard-coding colors in components; use CSS variables so themes keep working.

## Security checklist for new endpoints

- [ ] Validate and bound all input (`cleanText` / allowlists)
- [ ] Use parameterized SQL only
- [ ] Mutating admin routes: `requireAdmin` + `requireCsrf`
- [ ] File paths: resolve under `uploadDir`, reject `..`
- [ ] Rate-limit abusive surfaces
- [ ] Do not reflect unsanitized HTML into `innerHTML` (library already escapes)

## Tests

```bash
npm test
```

Add tests next to behavior you change (`test/*.test.js`). Prefer pure unit tests for extractors/sanitizers; use a temp DB directory for service tests (see `test/themes.test.js`).

## Logging & ops

- App logs to stdout (captured by systemd/journald)
- `journalctl -u audiobooth -f` for live logs
- Disk watch: `/var/lib/audiobooth/uploads` grows with every take
