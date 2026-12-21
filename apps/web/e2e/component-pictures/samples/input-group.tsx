import { SearchIcon } from 'lucide-react';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from '@/shadcn/components/ui/input-group';

export default function InputGroupSample() {
  return (
    <>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput aria-label="Search" placeholder="Search" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton>Go</InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <InputGroup>
        <InputGroupAddon>
          <InputGroupText>£</InputGroupText>
        </InputGroupAddon>
        <InputGroupInput aria-label="Amount" defaultValue="12.50" aria-invalid />
      </InputGroup>
      <InputGroup>
        <InputGroupTextarea aria-label="Note" defaultValue="A note over two lines" />
        <InputGroupAddon align="block-end">
          <InputGroupText>21 characters</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </>
  );
}
