import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shadcn/components/ui/table';

export default function TableSample() {
  return (
    <Table>
      <TableCaption>A table with a caption.</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Role</TableHead>
          <TableHead className="text-right">Hours</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Priya Shah</TableCell>
          <TableCell>Chef</TableCell>
          <TableCell className="text-right">32</TableCell>
        </TableRow>
        <TableRow data-state="selected">
          <TableCell>Sam Jones</TableCell>
          <TableCell>Bar</TableCell>
          <TableCell className="text-right">24</TableCell>
        </TableRow>
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={2}>Total</TableCell>
          <TableCell className="text-right">56</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
