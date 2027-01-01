import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { ShiftMarkList } from '@/features/rota/components/shift-mark-list/shift-mark-list';
import { markOfResponse } from '@/features/rota/utils/mark-of-response/mark-of-response';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';
import { shownResponse } from '@/features/staff-links/utils/shown-response/shown-response';
import { Item } from '@/components/item/item';
import { ItemContent } from '@/components/item-content/item-content';
import { ItemDescription } from '@/components/item-description/item-description';
import { ItemTitle } from '@/components/item-title/item-title';
import type { ViewerWorkingPerson } from '../viewer-working-on-day/viewer-working-on-day';

export function ViewerWorkingRow({ person: { staffMember, shifts } }: { person: ViewerWorkingPerson }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  return (
    <Item role="listitem" layout="ruled">
      <ItemContent>
        <ItemTitle look="name">{staffMember.name}</ItemTitle>
        {shifts.map(({ shift, times }) => {
          const response = shownResponse(shift);
          return (
            <Fragment key={shift.id}>
              <ItemDescription>{[shift.role, times].filter(Boolean).join(', ')}</ItemDescription>
              {isPhone && (
                <ShiftMarkList
                  look="row"
                  label={t('rota.daySheet.marksLabel', { name: staffMember.name, times })}
                  marks={[{ mark: markOfResponse[response], words: t(shiftMarks[markOfResponse[response]].words) }]}
                />
              )}
            </Fragment>
          );
        })}
      </ItemContent>
    </Item>
  );
}
