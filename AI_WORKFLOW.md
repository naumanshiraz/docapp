# AI workflow note

## Which AI tools I used

Claude (Anthropic), used conversationally as a pair-programmer for the full
build — scaffolding the Express routes, the SQLite schema, the React pages,
and the docs in this folder.

## Where AI materially sped up the work

- **Boilerplate that has one obviously-correct shape**: Express route
  wiring, the auth middleware (JWT cookie issue/verify), Vite config with a
  dev proxy, and the CRUD routes for documents. Writing these by hand isn't
  hard, but it's exactly the kind of code where an AI assistant removes
  typing time without adding risk, because the correctness is easy to check
  by reading it.
- **The Markdown-to-HTML upload converter.** Having a first draft to react
  to (rather than starting from a blank file) made it faster to decide what
  subset of Markdown was actually worth supporting for this scope (headings,
  bold/italic, lists) versus over-building a full parser.
- **First-pass test scaffolding.** Getting a runnable Jest + Supertest
  structure in place quickly (ESM config, an isolated per-run SQLite file)
  so I could focus my own attention on *which* scenarios mattered — access
  before/after sharing, permission enforcement, sanitization — rather than
  the test harness plumbing.

## What I changed or rejected from the AI's first pass

- **The rich-text editor.** The first draft leaned harder on
  `document.execCommand` without acknowledging it's a legacy API. I kept the
  approach (it's the right tradeoff for this scope) but explicitly called
  out the limitation in `ARCHITECTURE.md` rather than let it look like an
  unconsidered choice — this is exactly the kind of thing where an AI will
  produce working code without necessarily flagging its own tradeoffs.
- **Sanitization.** An early version of the content-saving path stored
  editor HTML directly with no server-side sanitization. I added the
  allowlist-based `sanitizeDocumentHtml` step and a test asserting a
  `<script>` tag gets stripped, since content will eventually come from
  other users' browsers (shared documents, uploads) and not just the
  current session.
- **Permission checks.** I tightened the document routes so every
  read/write re-derives the caller's role (`owner` / `edit` / `view` /
  none) from the database on each request, rather than trusting anything
  client-supplied — and wrote the test suite specifically to prove a
  `view`-permission user gets a 403 on `PATCH` and `DELETE`.

## How I verified correctness, UX quality, and reliability

- **Automated tests** (`server/tests/documents.test.js`) exercise the
  access-control matrix end-to-end through real HTTP requests against the
  Express app: registration validation, pre-share 403s, post-share
  view-only access, edit-permission upgrades, sanitization, and
  owner-only delete — these are the properties I'd most worry an AI-written
  permission system could get subtly wrong, so they're the ones with
  explicit test coverage rather than just manual clicking.
- **Manual walkthrough** of the full user flow locally (register → create
  document → format text → upload a Markdown file → share with a second
  seeded account → confirm the second account sees it under "Shared with
  me" with the correct permission badge → confirm a view-only share can't
  edit).
- **Read every file it produced** rather than accepting output wholesale —
  in particular the SQL (foreign keys, `ON CONFLICT` upsert for re-sharing),
  the auth middleware, and the sanitizer, since those are the places where a
  plausible-looking bug is most costly.
