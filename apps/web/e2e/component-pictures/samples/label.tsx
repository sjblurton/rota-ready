import { Input } from '@/shadcn/components/ui/input';
import { Label } from '@/shadcn/components/ui/label';

export default function LabelSample() {
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="label-enabled">A label</Label>
        <Input id="label-enabled" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="label-disabled">A label for a disabled input</Label>
        <Input id="label-disabled" disabled />
      </div>
    </>
  );
}
