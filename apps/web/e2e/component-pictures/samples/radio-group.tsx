import { Label } from '@/shadcn/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/shadcn/components/ui/radio-group';

const options = [
  { value: 'one', label: 'Chosen', disabled: false },
  { value: 'two', label: 'Not chosen', disabled: false },
  { value: 'three', label: 'Disabled', disabled: true },
];

export default function RadioGroupSample() {
  return (
    <RadioGroup defaultValue="one" aria-label="Options">
      {options.map(({ value, label, disabled }) => (
        <div key={value} className="flex items-center gap-2">
          <RadioGroupItem id={`radio-${value}`} value={value} disabled={disabled} />
          <Label htmlFor={`radio-${value}`}>{label}</Label>
        </div>
      ))}
    </RadioGroup>
  );
}
