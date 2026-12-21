import { Checkbox } from '@/shadcn/components/ui/checkbox';

export default function CheckboxSample() {
  return (
    <div className="flex items-center gap-3">
      <Checkbox aria-label="Unchecked" />
      <Checkbox aria-label="Checked" defaultChecked />
      <Checkbox aria-label="Disabled" disabled />
      <Checkbox aria-label="Disabled and checked" disabled defaultChecked />
      <Checkbox aria-label="Invalid" aria-invalid />
    </div>
  );
}
