import { CircleAlertIcon, InfoIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/shadcn/components/ui/alert';

export default function AlertSample() {
  return (
    <>
      <Alert>
        <InfoIcon />
        <AlertTitle>A default alert</AlertTitle>
        <AlertDescription>Something worth knowing about.</AlertDescription>
      </Alert>
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>A destructive alert</AlertTitle>
        <AlertDescription>Something that needs fixing.</AlertDescription>
      </Alert>
    </>
  );
}
