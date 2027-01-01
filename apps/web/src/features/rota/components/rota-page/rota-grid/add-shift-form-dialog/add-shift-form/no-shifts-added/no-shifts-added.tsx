import { FieldError } from '@/components/field-error/field-error';
import { scrollIntoViewWhenShown } from '@/features/rota/components/rota-page/rota-grid/scroll-into-view-when-shown/scroll-into-view-when-shown';

export function NoShiftsAdded({ reason }: { reason: string }) {
  return (
    <div ref={scrollIntoViewWhenShown}>
      <FieldError>{reason}</FieldError>
    </div>
  );
}
