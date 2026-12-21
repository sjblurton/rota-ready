import { Textarea } from '@/shadcn/components/ui/textarea';

export default function TextareaSample() {
  return (
    <>
      <Textarea aria-label="Empty" placeholder="A placeholder" />
      <Textarea aria-label="Filled" defaultValue="A value" />
      <Textarea aria-label="Disabled" defaultValue="Disabled" disabled />
      <Textarea aria-label="Invalid" defaultValue="Invalid" aria-invalid />
    </>
  );
}
