import { FieldError } from '@/components/field-error/field-error';
import { scrollIntoViewWhenShown } from '@/features/rota/components/rota-page/rota-grid/scroll-into-view-when-shown/scroll-into-view-when-shown';

type ShiftRefusalProps = { error: { message?: string | undefined } };

export function ShiftRefusal({ error }: ShiftRefusalProps) {
  return (
    <div ref={scrollIntoViewWhenShown}>
      <FieldError errors={[error]} />
    </div>
  );
}
