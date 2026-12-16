import type { ExamplePart } from "@/core/grammar-text";

/** Text with its bold runs in bold, as a Grammar Example marks them. */
export function BoldText({ parts }: { parts: ExamplePart[] }) {
  return parts.map((part, i) =>
    part.bold ? (
      <strong key={i} className="font-semibold text-foreground">
        {part.text}
      </strong>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}
