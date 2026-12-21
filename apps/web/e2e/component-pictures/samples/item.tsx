import { Button } from '@/shadcn/components/ui/button';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/shadcn/components/ui/item';

const variants = ['default', 'outline', 'muted'] as const;

export default function ItemSample() {
  return (
    <ItemGroup className="gap-3">
      {variants.map((variant) => (
        <Item key={variant} variant={variant}>
          <ItemContent>
            <ItemTitle>An item, {variant}</ItemTitle>
            <ItemDescription>With a description.</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button variant="outline" size="sm">
              Action
            </Button>
          </ItemActions>
        </Item>
      ))}
      <Item size="sm" variant="outline">
        <ItemContent>
          <ItemTitle>A small item</ItemTitle>
        </ItemContent>
      </Item>
    </ItemGroup>
  );
}
