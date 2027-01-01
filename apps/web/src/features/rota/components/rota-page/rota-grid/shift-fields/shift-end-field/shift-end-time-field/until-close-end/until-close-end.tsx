import { FieldDescription } from '@/shadcn/components/ui/field';

type UntilCloseEndProps = { time: string | null; length: string | null };

export function UntilCloseEnd({ time, length }: UntilCloseEndProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="flex h-11 items-center text-xl font-semibold tabular-nums max-lg:h-12">{time ?? '–'}</p>
      {length && <FieldDescription>{length}</FieldDescription>}
    </div>
  );
}
