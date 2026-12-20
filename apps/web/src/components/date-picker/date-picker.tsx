import { formatLocalDate } from '@rota-ready/shared';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { useState, type Ref } from 'react';
import { enGB } from 'react-day-picker/locale';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Calendar } from '@/shadcn/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/shadcn/components/ui/popover';
import { cn } from '@/shadcn/lib/utils';

interface DatePickerProps {
  id: string;
  labelId: string;
  ref: Ref<HTMLButtonElement>;
  value: string;
  onChange: (localDate: string) => void;
  notBefore?: string;
  invalid: boolean;
  describedBy: string;
}

function dateOf(localDate: string): Date {
  return new Date(`${localDate}T00:00:00`);
}

function localDateOfPicked(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

const invalidLook = [
  'border-destructive ring-3 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/20',
  'dark:border-destructive/50 dark:ring-destructive/40 dark:focus-visible:border-destructive/50 dark:focus-visible:ring-destructive/40',
].join(' ');

export function DatePicker({ id, labelId, ref, value, onChange, notBefore, invalid, describedBy }: DatePickerProps) {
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
          aria-describedby={describedBy}
          className={cn('w-full justify-start font-normal', invalid && invalidLook)}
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
