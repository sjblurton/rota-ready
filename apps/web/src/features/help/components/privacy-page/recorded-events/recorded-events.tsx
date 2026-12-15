import { usageEventNames, type UsageEventName } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

const descriptionKeys = {
  draft_started: 'privacy.events.draft_started',
  draft_finished: 'privacy.events.draft_finished',
  rota_published: 'privacy.events.rota_published',
  staff_member_added: 'privacy.events.staff_member_added',
} as const satisfies Record<UsageEventName, string>;

function descriptionKeyOf(name: string) {
  return name in descriptionKeys ? descriptionKeys[name as UsageEventName] : null;
}

export function RecordedEvents() {
  const { t } = useTranslation();

  return (
    <ul className="flex flex-col gap-2">
      {usageEventNames.map((name) => {
        const key = descriptionKeyOf(name);
        return (
          <li key={name} className="flex flex-wrap items-baseline gap-x-2">
            <code className="rounded bg-muted px-1.5 py-0.5 text-sm text-foreground">{name}</code>
            {key && <span>{t(key)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
