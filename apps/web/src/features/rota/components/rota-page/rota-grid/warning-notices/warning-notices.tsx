import { TriangleAlert } from 'lucide-react';

export function WarningNotices({ notices }: { notices: string[] }) {
  return (
    <ul aria-live="polite" className={notices.length === 0 ? 'sr-only' : 'flex flex-col gap-2'}>
      {notices.map((notice) => (
        <li
          key={notice}
          className="flex items-start gap-2 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {notice}
        </li>
      ))}
    </ul>
  );
}
