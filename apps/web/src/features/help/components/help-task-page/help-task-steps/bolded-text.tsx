export const BOLD_MARK = '**';

export function BoldedText({ text }: { text: string }) {
  return text.split(BOLD_MARK).map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-semibold text-foreground">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
