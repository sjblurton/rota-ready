import { CalendarCheck, History, Lock } from 'lucide-react';

export const markerIcon = { today: CalendarCheck, past: History, closed: Lock } as const;
export const todayClassName = 'border-today-border bg-today text-today-foreground';
