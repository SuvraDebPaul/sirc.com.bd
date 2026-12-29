// src/components/admin/settings/device-list.tsx
// Where an account is signed in: "Chrome on Windows", and since when.

import { Pill } from "@/components/admin/shared/page/badges";
import { describeDevice } from "@/lib/admin/settings/staff";
import { formatAgo, formatDateTime } from "@/lib/admin/shared/format";

export const DeviceList = ({
  devices,
  now,
}: {
  devices: {
    id: string;
    userAgent: string | null;
    createdAt: Date;
    /** The browser this page is open in. */
    current?: boolean;
  }[];
  now: number;
}) => (
  <ul className="-my-2.5 divide-y divide-border/60 text-sm">
    {devices.map((d) => (
      <li
        key={d.id}
        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 py-2.5"
      >
        <span className="font-medium">{describeDevice(d.userAgent)}</span>
        {d.current ? (
          <Pill tone="green">This device</Pill>
        ) : (
          <time
            dateTime={d.createdAt.toISOString()}
            title={formatDateTime(d.createdAt)}
            className="text-[13px] text-muted-foreground"
          >
            since {formatAgo(d.createdAt, now)}
          </time>
        )}
      </li>
    ))}
  </ul>
);
