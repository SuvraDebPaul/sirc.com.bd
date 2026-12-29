// src/components/admin/todo/line-reminder.tsx
import type { ComponentProps } from "react";
import { LineGap, lineAction } from "@/components/admin/shared/lists/list-line";
import { RemindLater } from "./todo-forms";

type Props = Omit<ComponentProps<typeof RemindLater>, "note" | "className">;

/** "Remind me later" at the end of a line, or its empty space where it makes no sense. */
export const LineReminder = ({
  show,
  reminder,
  ...rest
}: Props & { show: boolean; reminder: { note: string | null } | null }) =>
  show ? (
    <RemindLater
      {...(rest as Props)}
      note={reminder?.note ?? null}
      className={lineAction}
    />
  ) : (
    <LineGap />
  );
