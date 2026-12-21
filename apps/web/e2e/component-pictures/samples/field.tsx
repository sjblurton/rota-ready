import { Checkbox } from '@/shadcn/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';

export default function FieldSample() {
  return (
    <FieldSet>
      <FieldLegend>A field set</FieldLegend>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="field-name">Name</FieldLabel>
          <Input id="field-name" defaultValue="Priya Shah" />
          <FieldDescription>How they appear on the Rota.</FieldDescription>
        </Field>
        <Field data-invalid>
          <FieldLabel htmlFor="field-email">Email</FieldLabel>
          <Input id="field-email" defaultValue="not an email" aria-invalid />
          <FieldError>Enter a valid email.</FieldError>
        </Field>
        <Field orientation="horizontal">
          <Checkbox id="field-text" defaultChecked />
          <FieldLabel htmlFor="field-text">Send texts</FieldLabel>
        </Field>
      </FieldGroup>
    </FieldSet>
  );
}
