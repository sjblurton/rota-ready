import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';

export default function AccordionSample() {
  return (
    <Accordion type="single" collapsible defaultValue="open">
      <AccordionItem value="open">
        <AccordionTrigger>An open item</AccordionTrigger>
        <AccordionContent>The content of the open item.</AccordionContent>
      </AccordionItem>
      <AccordionItem value="closed">
        <AccordionTrigger>A closed item</AccordionTrigger>
        <AccordionContent>The content of the closed item.</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
