# Submission contents

- `server/` — Express + SQLite backend (auth, documents, sharing, upload)
- `client/` — React + Vite frontend
- `README.md` — local setup/run instructions, deployment notes, seeded demo
  accounts, known gaps
- `ARCHITECTURE.md` — architecture note: priorities, key decisions, tradeoffs
- `AI_WORKFLOW.md` — AI usage note
- `server/tests/documents.test.js` — automated test suite (registration,
  document CRUD, access control, sharing/permissions, sanitization)
- `walkthrough-video-url.txt` — link to the recorded walkthrough
- `LIVE_URL.txt` — live deployment link

## Demo accounts (also seeded automatically by the server on first run)

| Email | Password |
|---|---|
| alice@example.com | password123 |
| bob@example.com | password123 |

## What's working

- Register / log in / log out with real hashed passwords + session cookie
- Create, rename, edit, and reopen documents; content persists in SQLite
- Rich text formatting: bold, italic, underline, H1/H2/H3, bulleted and
  numbered lists
- Upload a `.txt` or `.md` file to create a new document from it
- Share a document with another user at "view" or "edit" permission;
  dashboard distinguishes owned vs. shared documents
- Server-side enforcement of permissions on every document route (not just
  hidden in the UI)
- Automated test suite covering the above

## What's incomplete

See "What's incomplete / deliberately out of scope" in `README.md` —
in short: no real-time collaboration, no version history, no `.docx`
import, last-write-wins on concurrent edits.

## What I'd build next with 2-4 more hours

Optimistic concurrency on saves, `.docx` upload support, and basic version
history via periodic content snapshots (all detailed in `ARCHITECTURE.md`).
