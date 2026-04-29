# Memory Garden App

This project now includes:

- `app.html`: main mobile-first UI
- `styles.css`: layout and animations
- `app.js`: particle scene, upload flow, subtitle card, hallway, and frontend API calls
- `server.js`: local backend for Gemini image analysis and chat
- `.env.example`: environment variable template
- `start-server.bat`: easiest Windows start script

## Gemini setup

1. Create a GitHub PAT with the `models: read` permission.
2. Copy `.env.example` to `.env`.
3. Put your real key into `GITHUB_PAT=...`.

## Start the app

1. Double-click `start-server.bat`
2. Open `http://localhost:3000`

Do not open `app.html` with `file:///` if you want real AI replies. Use the local server URL instead.

## Test

You can verify the API by posting to:

```bash
curl -X POST http://localhost:3000/api/opening \
  -H "Content-Type: application/json" \
  -d "{\"imageName\":\"test.jpg\",\"imageBase64\":\"\",\"mimeType\":\"image/jpeg\"}"
```
