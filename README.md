# Announcement Assistant

Practice speeches with live transcript capture, volume tracking, script matching, and AI coaching feedback.

## Features

- Paste your speech script.
- Record your voice from the browser.
- Track loudness, pace (words per minute), and script match percentage.
- Mark phrases that need strong emphasis (for example: "i LOVE bananas and apples").
- Generate coaching feedback using OpenAI (or fallback rule-based feedback if no API key is set).

## Setup

1. Install dependencies:
   - `npm install`
2. Configure environment:
   - Copy `.env.example` to `.env`
   - Set `OPENAI_API_KEY` (optional, but recommended)
   - Optional: set `OPENAI_MODEL` (defaults to `gpt-4.1`)
3. Start the app:
   - `npm start`
4. Open in your browser:
   - `http://localhost:3000`

## Notes

- For best speech recognition support, use Chrome or Edge desktop.
- If OpenAI key is missing, the app still works with local rule-based coaching.
- The language picker changes both UI language and speech recognition locale (`en-US`, `fr-FR`, `es-ES`).
