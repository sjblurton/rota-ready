import { Input } from '@/shadcn/components/ui/input';

export default function InputSample() {
  return (
    <>
      <Input aria-label="Empty" placeholder="A placeholder" />
      <Input aria-label="Filled" defaultValue="A value" />
      <Input aria-label="Disabled" defaultValue="Disabled" disabled />
      <Input aria-label="Invalid" defaultValue="Invalid" aria-invalid />
    </>
  );
}
