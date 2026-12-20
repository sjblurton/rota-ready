import { Calendar } from '@/shadcn/components/ui/calendar';

export default function CalendarSample() {
  return <Calendar mode="single" defaultMonth={new Date(2026, 10, 1)} selected={new Date(2026, 10, 18)} />;
}
