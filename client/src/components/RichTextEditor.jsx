import React, { useEffect, useRef } from "react";

// A small, purpose-built rich text editor. It's a thin layer over a
// contentEditable <div>: the toolbar issues native execCommand formatting
// commands (still broadly supported for exactly this kind of scoped,
// single-document editing) and we read the resulting HTML back out on every
// input event. No external editor library (Tiptap/Slate/Quill) is used.
//
// Known tradeoff: execCommand is a legacy API and its long-term browser
// support is uncertain. For the scope of this project (a coherent, working
// editing experience today) that tradeoff is acceptable and is called out
// in the architecture note; a production rewrite would move to a
// selection/range model owned entirely by our own code.

const BLOCKS = [
  { label: "P", command: "formatBlock", value: "P", title: "Paragraph" },
  { label: "H1", command: "formatBlock", value: "H1", title: "Heading 1" },
  { label: "H2", command: "formatBlock", value: "H2", title: "Heading 2" },
  { label: "H3", command: "formatBlock", value: "H3", title: "Heading 3" },
];

const INLINE = [
  { label: "B", command: "bold", title: "Bold (Ctrl+B)", className: "fmt-bold" },
  { label: "I", command: "italic", title: "Italic (Ctrl+I)", className: "fmt-italic" },
  { label: "U", command: "underline", title: "Underline (Ctrl+U)", className: "fmt-underline" },
];

const LISTS = [
  { label: "• List", command: "insertUnorderedList", title: "Bulleted list" },
  { label: "1. List", command: "insertOrderedList", title: "Numbered list" },
];

export default function RichTextEditor({ value, onChange, readOnly }) {
  const ref = useRef(null);
  const isFocused = useRef(false);

  // Keep the DOM in sync with `value`, but don't stomp on the user's cursor
  // while they're actively typing (only sync when the field isn't focused,
  // e.g. right after the document loads or a save round-trips).
  useEffect(() => {
    if (ref.current && !isFocused.current && ref.current.innerHTML !== value) {
      ref.current.innerHTML = value || "<p></p>";
    }
  }, [value]);

  function emitChange() {
    if (ref.current) onChange(ref.current.innerHTML);
  }

  function runCommand(command, cmdValue) {
    if (readOnly) return;
    ref.current?.focus();
    document.execCommand(command, false, cmdValue);
    emitChange();
  }

  return (
    <div className="editor-wrapper">
      {!readOnly && (
        <div className="editor-toolbar">
          <div className="toolbar-group">
            {BLOCKS.map((b) => (
              <button
                key={b.value}
                type="button"
                title={b.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => runCommand(b.command, b.value)}
              >
                {b.label}
              </button>
            ))}
          </div>
          <div className="toolbar-divider" />
          <div className="toolbar-group">
            {INLINE.map((b) => (
              <button
                key={b.command}
                type="button"
                title={b.title}
                className={b.className}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => runCommand(b.command)}
              >
                {b.label}
              </button>
            ))}
          </div>
          <div className="toolbar-divider" />
          <div className="toolbar-group">
            {LISTS.map((b) => (
              <button
                key={b.command}
                type="button"
                title={b.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => runCommand(b.command)}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div
        ref={ref}
        className={`editor-surface ${readOnly ? "read-only" : ""}`}
        contentEditable={!readOnly}
        suppressContentEditableWarning
        onFocus={() => (isFocused.current = true)}
        onBlur={() => (isFocused.current = false)}
        onInput={emitChange}
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey)) return;
          if (e.key.toLowerCase() === "b") { e.preventDefault(); runCommand("bold"); }
          if (e.key.toLowerCase() === "i") { e.preventDefault(); runCommand("italic"); }
          if (e.key.toLowerCase() === "u") { e.preventDefault(); runCommand("underline"); }
        }}
      />
    </div>
  );
}
