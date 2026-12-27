"use client"

import { useEditor, EditorContent } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { useEditorStore } from "@/store/use-editor-store"
import { IndicTyping } from "@/extensions/indic-typing"
import FontFamily from "@tiptap/extension-font-family"
import { FontSize, TextStyle } from "@tiptap/extension-text-style"
import Underline from "@tiptap/extension-underline"
import Color from "@tiptap/extension-color"
import TextAlign from "@tiptap/extension-text-align"
import Highlight from "@tiptap/extension-highlight"
import { Table } from "@tiptap/extension-table"
import TableRow from "@tiptap/extension-table-row"
import TableHeader from "@tiptap/extension-table-header"
import TableCell from "@tiptap/extension-table-cell"
import Image from "@tiptap/extension-image"
import Link from "@tiptap/extension-link"
import TaskList from "@tiptap/extension-task-list"
import TaskItem from "@tiptap/extension-task-item"
import Subscript from "@tiptap/extension-subscript"
import Superscript from "@tiptap/extension-superscript"
import Placeholder from "@tiptap/extension-placeholder"
import Collaboration from "@tiptap/extension-collaboration"
import CollaborationCaret from "@tiptap/extension-collaboration-caret"
import type { User } from "@/lib/api"
import { DocumentFormat, Footnote, PageBreak, TableOfContents } from "@/extensions/document-format"
import { Search } from "@/extensions/search"
import { Spelling } from "@/extensions/spelling"
import { editFootnote } from "./footnotes"
import { useRoom } from "./room"
import { t, useLanguage } from "@/lib/i18n"
import { useEffect } from "react"
import { Extension } from "@tiptap/core"
import CharacterCount from '@tiptap/extension-character-count'
// --- CUSTOM BACKSPACE TABLE DELETION ---
// This listens for Backspace. If you are at the very start of the first cell, it deletes the table.
const TableDeleteHelper = Extension.create({
  name: 'tableDeleteHelper',
  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const { selection } = editor.state;
        
        // If the user has highlighted text, let standard backspace handle it
        if (!selection.empty) return false;

        // Check if we are inside a table
        if (editor.isActive('table')) {
          const { $anchor } = selection;
          let tableDepth = -1;
          
          // Find the exact depth of the table node in the document tree
          for (let d = $anchor.depth; d > 0; d--) {
            if ($anchor.node(d).type.name === 'table') {
              tableDepth = d;
              break;
            }
          }

          if (tableDepth !== -1) {
            // Check our exact position: Row index, Column index, and Text block index
            const rowIndex = $anchor.index(tableDepth);
            const colIndex = $anchor.index(tableDepth + 1);
            const blockIndex = $anchor.index(tableDepth + 2);

            // If we are in Row 0, Col 0, Block 0, and cursor is at the very front (Offset 0)
            if (rowIndex === 0 && colIndex === 0 && blockIndex === 0 && $anchor.parentOffset === 0) {
              editor.chain().focus().deleteTable().run();
              return true; // Successfully deleted the table, stop default backspace
            }
          }
        }
        return false;
      }
    };
  },
});

interface EditorProps {
  user: User;
  /** Editor JSON to fill the document with the first time it is opened. */
  initialContent: string | null;
}

/** The same person always gets the same cursor colour. */
const cursorColor = (id: string) => {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return `hsl(${hash} 65% 40%)`;
};

export const Editor = ({ user, initialContent }: EditorProps) => {
  const setEditor = useEditorStore((state) => state.setEditor)
  const room = useRoom()

  const editor = useEditor({
    onCreate({ editor }) {
      setEditor(editor)
      if (initialContent && room.document.getXmlFragment("default").length === 0) {
        const content = JSON.parse(initialContent)
        editor.commands.setContent(content)
        // A copied document also brings its page settings.
        if (content.page) for (const [name, value] of Object.entries(content.page)) room.document.getMap("page").set(name, value)
      }
    },
    onDestroy() {
      setEditor(null)
    },
    editorProps: {
      handleClickOn(_view, _pos, node, nodePos) {
        const { editor } = useEditorStore.getState()
        if (node.type.name !== "footnote" || !editor) return false
        void editFootnote(editor, nodePos)
        return true
      },
      attributes: {
        class: "focus:outline-none w-full h-full text-foreground prose prose-sm max-w-none",
      },
    },
    extensions: [
      Collaboration.configure({ document: room.document }),
      CollaborationCaret.configure({
        provider: room,
        user: { name: user.name, color: cursorColor(user.id) },
      }),
      StarterKit.configure({
        undoRedo: false, // Collaboration brings its own, which only undoes your own edits
        link: false,
        underline: false,
        bulletList: { keepMarks: true, keepAttributes: false },
        orderedList: { keepMarks: true, keepAttributes: false },
      }),
      TextStyle,
      FontFamily,
      FontSize,
      TableDeleteHelper,
      DocumentFormat,
      PageBreak,
      TableOfContents,
      Footnote,
      Search,
      Spelling,
      Underline,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      IndicTyping,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Image.configure({ inline: true, allowBase64: true }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { class: "text-primary underline cursor-pointer" },
      }),
      Subscript,
      Superscript,
      Placeholder.configure({
        placeholder: () => t("यहाँ टाइप करें... Start typing here..."),
      }),
      CharacterCount
    ],
    immediatelyRender: false,
  })

  // Draws the hint in an empty document again.
  const { messages } = useLanguage()
  useEffect(() => { if (editor && !editor.isDestroyed) editor.view.dispatch(editor.state.tr) }, [editor, messages])

  return (
    <div className="w-full h-full">
      <EditorContent editor={editor} />
    </div>
  )
}
