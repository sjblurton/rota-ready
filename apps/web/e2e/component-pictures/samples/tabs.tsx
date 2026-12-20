import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shadcn/components/ui/tabs';

const variants = ['default', 'line'] as const;

export default function TabsSample() {
  return variants.map((variant) => (
    <Tabs key={variant} defaultValue="one">
      <TabsList variant={variant}>
        <TabsTrigger value="one">Selected, {variant}</TabsTrigger>
        <TabsTrigger value="two">Other</TabsTrigger>
        <TabsTrigger value="three" disabled>
          Disabled
        </TabsTrigger>
      </TabsList>
      <TabsContent value="one">The selected tab's content.</TabsContent>
    </Tabs>
  ));
}
