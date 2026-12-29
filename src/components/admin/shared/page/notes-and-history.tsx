// src/components/admin/shared/page/notes-and-history.tsx
import type { ComponentProps } from "react";
import { NoteForm } from "./record-forms";
import { Timeline } from "./timeline";

/** Writing a note about a record, and everything that happened to it. */
export const NotesAndHistory = ({
  entries,
  ...note
}: ComponentProps<typeof NoteForm> & ComponentProps<typeof Timeline>) => (
  <>
    <NoteForm {...note} />
    <div className="mt-6 border-t border-border/60 pt-6">
      <Timeline entries={entries} />
    </div>
  </>
);
