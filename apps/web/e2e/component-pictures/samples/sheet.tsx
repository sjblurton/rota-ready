import { Button } from '@/shadcn/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/shadcn/components/ui/sheet';

export default function SheetSample() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="self-start">
          Open the sheet
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Ana Ash</SheetTitle>
          <SheetDescription>Chef, 8h this Week.</SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
}
