// src/components/admin/timeline.tsx
// Activity history on an order, lead or product, newest first, ending with when it came in.
import {
  ArrowRightLeft,
  GalleryHorizontal,
  ImageIcon,
  Inbox,
  KeyRound,
  LogOut,
  type LucideIcon,
  MessageSquareText,
  PencilLine,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import { formatAgo, formatDateTime } from "@/lib/admin/format";

type Entry = {
  id: string;
  action: string;
  detail: string | null;
  createdAt: Date;
  staff: { name: string } | null;
};

const kinds: Record<string, { icon: LucideIcon; verb: string | null }> = {
  note: { icon: MessageSquareText, verb: "added a note" },
  status: { icon: ArrowRightLeft, verb: "changed status" },
  edited: { icon: PencilLine, verb: null },
  image: { icon: ImageIcon, verb: null },
  slider: { icon: GalleryHorizontal, verb: null },
  role: { icon: ShieldCheck, verb: "changed the role" },
  password: { icon: KeyRound, verb: null },
  access: { icon: UserCog, verb: null },
  signout: { icon: LogOut, verb: null },
  created: { icon: Inbox, verb: null },
};

export function Timeline({
  entries,
  created,
}: {
  entries: Entry[];
  /** Adds a final "came in" row. Leave out when a "created" entry is already logged. */
  created?: { at: Date; label: string; by?: string };
}) {
  const now = Date.now();
  const rows: (Entry & { by?: string })[] = [
    ...entries,
    ...(created
      ? [
          {
            id: "created",
            action: "created",
            detail: created.label,
            createdAt: created.at,
            staff: null,
            by: created.by,
          },
        ]
      : []),
  ];
  return (
    <ol className="space-y-5">
      {rows.map((e) => {
        const kind = kinds[e.action] ?? kinds.created;
        const Icon = kind.icon;
        return (
          <li key={e.id} className="flex gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">
                  {e.staff?.name ?? e.by ?? "Website"}
                </span>{" "}
                {kind.verb}
                {" · "}
                <time
                  dateTime={e.createdAt.toISOString()}
                  title={formatDateTime(e.createdAt)}
                >
                  {formatAgo(e.createdAt, now)}
                </time>
              </p>
              {e.detail ? (
                <p
                  className={
                    e.action === "note"
                      ? "mt-1.5 rounded-lg border bg-muted/30 px-3 py-2 whitespace-pre-wrap"
                      : "mt-0.5 font-medium"
                  }
                >
                  {e.detail}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
