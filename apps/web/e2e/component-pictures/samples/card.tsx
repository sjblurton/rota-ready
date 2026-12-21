import { Button } from '@/shadcn/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card';

const sizes = ['default', 'sm'] as const;

export default function CardSample() {
  return sizes.map((size) => (
    <Card key={size} size={size}>
      <CardHeader>
        <CardTitle>A card, size {size}</CardTitle>
        <CardDescription>With a description.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm">
            Action
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>The content of the card.</CardContent>
      <CardFooter>The footer of the card.</CardFooter>
    </Card>
  ));
}
