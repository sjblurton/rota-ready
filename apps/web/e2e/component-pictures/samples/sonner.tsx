import { toast } from 'sonner';
import { Button } from '@/shadcn/components/ui/button';
import { Toaster } from '@/shadcn/components/ui/sonner';

export default function SonnerSample() {
  return (
    <>
      <Toaster />
      <Button variant="outline" className="self-start" onClick={() => toast.success('Shift saved')}>
        Show a toast
      </Button>
    </>
  );
}
