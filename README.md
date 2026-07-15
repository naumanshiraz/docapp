# Docs — a small collaborative document editor

A scoped clone of the core Google-Docs-like workflow: create and edit
rich-text documents in the browser, import plain text/Markdown files as new
documents, and share documents with other users at view or edit permission.

## Stack

- **Backend:** Node.js + Express, SQLite (via `better-sqlite3`), JWT session
  stored in an httpOnly cookie, `bcryptjs` for password hashing.
- **Frontend:** React + Vite, React Router. The rich text editor is a small
  custom component (contentEditable + `execCommand`), not an external editor
  library — see `ARCHITECTURE.md` for why.
- **Persistence:** a single SQLite file (`server/data.sqlite`), created
  automatically on first run.

## Project layout

```
docapp/
  server/   # Express API + SQLite
  client/   # React app (Vite)
```

## Local setup

Requires Node.js 18+.

### 1. Backend

```bash
cd server
cp .env.example .env   # defaults are fine for local dev
npm install
npm run dev            # starts on http://localhost:4000
```

On first startup the server seeds two demo accounts so you can test sharing
immediately without registering fresh accounts:

| Email | Password |
|---|---|
| `alice@example.com` | `password123` |
| `bob@example.com` | `password123` |

(Registration also works normally for any new email/password.)

### 2. Frontend

In a second terminal:

```bash
cd client
npm install
npm run dev             # starts on http://localhost:5173
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` requests to
the backend on port 4000 (see `client/vite.config.js`), so no extra CORS
configuration is needed locally.

### Running the automated tests

```bash
cd server
npm install
npm test
```

This runs an end-to-end API test suite (`server/tests/documents.test.js`)
against a disposable SQLite file, covering registration, document creation,
access control before/after sharing, permission enforcement (view vs. edit),
content sanitization, and deletion rules.

## Production build / single-URL deployment

The Express server will serve the built frontend from the same origin if
`client/dist` exists, so the whole app can be deployed as one Node service:

```bash
cd client && npm install && npm run build   # produces client/dist
cd ../server && npm install
NODE_ENV=production JWT_SECRET=<something-long-and-random> npm start
```

This is the path used for the live deployment link — see the deployment
notes below for the exact host used.

## Supported file uploads

Only `.txt`, `.md`, and `.markdown` files, up to 2MB, are accepted (see the
"Upload" button on the dashboard). Markdown headings, bold/italic, and
bulleted/numbered lists are converted into the same rich-text format used by
the in-app editor; plain `.txt` files are split into paragraphs. Anything
else is rejected with a clear error message in the UI.

## Sharing model

- Every document has exactly one **owner** (the creator).
- The owner can share a document with any other registered user by email,
  granting either **view** or **edit** permission.
- The dashboard clearly separates **"My documents"** (owned) from
  **"Shared with me"**, and shows the permission level on shared items.
- Viewers with `view` permission can open and read a document but the editor
  is rendered read-only; `edit` permission allows full editing and
  autosaving. Only the owner can delete a document or manage its sharing
  list.

## What's incomplete / deliberately out of scope

- No real-time collaborative cursors — edits are single-user with autosave
  (see `ARCHITECTURE.md` for the reasoning).
- No password reset / email verification flow.
- No document version history (listed as an optional stretch item in the
  brief; not built here to keep scope tight).
- File upload only supports plain text and Markdown, not `.docx` — noted
  above and in the UI.

With another 2-4 hours, the next things I'd build are: a “remove trailing
edits” concurrency check (currently last-write-wins if two editors save at
once), `.docx` import, and a lightweight version history using periodic
content snapshots.
