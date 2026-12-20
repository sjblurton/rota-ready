import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { Input } from '@/shadcn/components/ui/input';

export default function DialogSample() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="self-start">
          Open the dialog
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a Shift</DialogTitle>
          <DialogDescription>Pick the start and end.</DialogDescription>
        </DialogHeader>
        <Input aria-label="Start" defaultValue="09:00" />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
