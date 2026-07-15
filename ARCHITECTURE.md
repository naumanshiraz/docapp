# Architecture note

## Goals for this scope

The brief asked for depth in a few areas rather than shallow coverage
everywhere. I prioritized, in order:

1. A document model and sharing/permission system that is actually correct
   (owner vs. view vs. edit, enforced server-side on every route) over a
   flashier editor.
2. A rich-text editing experience that feels coherent for the common cases
   (bold/italic/underline, headings, lists) rather than attempting a full
   word-processor feature set.
3. Enough automated testing to prove the access-control logic works, since
   that's the part most likely to have subtle bugs and the part a reviewer
   can't fully verify just by clicking around.

## Key decisions and tradeoffs

**Separate Express API + React frontend (not a single Next.js app).**
Chosen because it keeps the API surface explicit and framework-agnostic —
useful for a reviewer skimming route files — at the cost of running two dev
servers locally. In production, the Express server serves the built React
bundle from the same origin, so there's still a single deployable service
and a single URL.

**SQLite via `better-sqlite3`.** Synchronous, zero-config, file-based —
appropriate for this scope and makes the test suite fast and hermetic (each
test run points at a disposable database file via `DB_PATH`). The schema
(`users`, `documents`, `document_shares`) is intentionally small: a
document has one owner; sharing is a join table keyed by
`(document_id, user_id)` with a `permission` enum (`view`/`edit`).

**Real auth, not mocked.** JWT in an httpOnly cookie, passwords hashed with
bcrypt. Two demo accounts are seeded on server startup purely so a reviewer
doesn't have to register before testing sharing — the auth flow itself is
real, not a bypass.

**Custom rich-text editor over an editor library.** The brief only needs
bold/italic/underline, headings, and lists — a full library (Tiptap/Slate)
would have brought in a document schema, a plugin system, and a lot of
surface area that isn't needed here. I built a small `contentEditable`
component whose toolbar issues `document.execCommand` formatting commands
and reads the resulting HTML back out. This is a real tradeoff:
`execCommand` is a legacy browser API, and behavior differs slightly across
browsers at the edges (e.g. nested list formatting). For this scope it
produces a usable, coherent editing flow; a production version of this
product would replace it with a fully custom selection/range model (or, at
that point, adopt a proper editor library) rather than continuing to lean on
`execCommand`.

**Content stored as sanitized HTML.** The editor emits HTML, which is
stored as-is in `documents.content` and sanitized server-side (allowlist of
tags, no scripts/handlers) before it's ever persisted or re-served — this
matters once content can arrive from a different user's browser (uploads,
future collaborators), not just the current session's editor.

**Autosave over explicit save button.** Matches the brief's "save and
reopen" requirement while feeling closer to the target product experience.
Changes are debounced (800ms) client-side and written via `PATCH`. This is
last-write-wins — there's no operational-transform or conflict resolution —
which is a reasonable cut for a single-user-editing-at-a-time scope but
called out explicitly as a gap.

**File upload scope.** Only `.txt`/`.md`/`.markdown`, capped at 2MB, are
accepted (enforced both by extension check and `multer`'s file size limit).
Markdown is converted to the same HTML shape the editor produces via a
small hand-rolled converter (headings, bold/italic, lists) rather than a
full Markdown parser dependency — sufficient for the "upload becomes an
editable document" requirement without over-building.

## What I'd build next with more time

- Optimistic concurrency (reject a save if the document changed since the
  editor last loaded it, rather than silent last-write-wins).
- `.docx` import.
- Basic version history (periodic snapshots of `content`).
- Replacing `execCommand` with an owned selection/range implementation.
