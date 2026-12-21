import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/shadcn/components/ui/command';

export default function CommandSample() {
  return (
    <Command className="rounded-lg border">
      <CommandInput placeholder="Search" />
      <CommandList>
        <CommandEmpty>Nothing found.</CommandEmpty>
        <CommandGroup heading="Staff">
          <CommandItem>Priya Shah</CommandItem>
          <CommandItem>
            Sam Jones
            <CommandShortcut>Kitchen</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Roles">
          <CommandItem disabled>Chef, disabled</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
