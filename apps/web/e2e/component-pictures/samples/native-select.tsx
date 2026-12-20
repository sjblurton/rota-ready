import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select';

export default function NativeSelectSample() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <NativeSelect aria-label="Default">
        <NativeSelectOption>Monday</NativeSelectOption>
      </NativeSelect>
      <NativeSelect aria-label="Small" size="sm">
        <NativeSelectOption>Monday</NativeSelectOption>
      </NativeSelect>
      <NativeSelect aria-label="Disabled" disabled>
        <NativeSelectOption>Monday</NativeSelectOption>
      </NativeSelect>
      <NativeSelect aria-label="Invalid" aria-invalid>
        <NativeSelectOption>Monday</NativeSelectOption>
      </NativeSelect>
    </div>
  );
}
