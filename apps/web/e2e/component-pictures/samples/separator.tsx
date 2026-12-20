import { Separator } from '@/shadcn/components/ui/separator';

export default function SeparatorSample() {
  return (
    <>
      <div>Above</div>
      <Separator />
      <div>Below</div>
      <div className="flex h-6 items-center gap-3">
        <span>Left</span>
        <Separator orientation="vertical" />
        <span>Right</span>
      </div>
    </>
  );
}
