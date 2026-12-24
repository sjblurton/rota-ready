import { formatLocalDate } from '@rota-ready/shared';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { useState, type Ref } from 'react';
import { enGB } from 'react-day-picker/locale';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Calendar } from '@/shadcn/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/shadcn/components/ui/popover';

type DatePickerLook = 'normal' | 'tall';

const looks: Record<DatePickerLook, string> = {
  normal: 'max-lg:h-12 max-lg:text-base',
  tall: 'h-12 text-base',
};

interface DatePickerProps {
  id: string;
  labelId: string;
  ref: Ref<HTMLButtonElement>;
  value: string;
  onChange: (localDate: string) => void;
  notBefore?: string;
  invalid: boolean;
  describedBy: string;
  look?: DatePickerLook;
}

function dateOf(localDate: string): Date {
  return new Date(`${localDate}T00:00:00`);
}

function localDateOfPicked(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function DatePicker({
  id,
  labelId,
  ref,
  value,
  onChange,
  notBefore,
  invalid,
  describedBy,
  look = 'normal',
}: DatePickerProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const selected = value ? dateOf(value) : undefined;
  const earliest = notBefore ? dateOf(notBefore) : undefined;
  const shownMonth = selected ?? earliest;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          ref={ref}
          variant="outline"
          aria-labelledby={`${labelId} ${id}`}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={`w-full justify-start font-normal ${looks[look]}`}
        >
          <CalendarIcon aria-hidden />
          {value ? (
            formatLocalDate(value, { withYear: true })
          ) : (
            <span className="text-muted-foreground">{t('datePicker.pickDate')}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          locale={enGB}
          autoFocus
          {...(selected && { selected })}
          {...(shownMonth && { defaultMonth: shownMonth })}
          {...(earliest && { disabled: { before: earliest } })}
          onSelect={(date) => {
            onChange(date ? localDateOfPicked(date) : '');
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
