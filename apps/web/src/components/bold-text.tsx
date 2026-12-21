import type { ExamplePart } from "@flumii/core/grammar-text";

/**
 * Text with its bold runs in bold, as a Grammar Example marks them. With
 * `marked`, each run also sits on a mist highlight, so the grammar point
 * stands out of a sentence the way a pen would mark it.
 */
export function BoldText({ parts, marked = false }: { parts: ExamplePart[]; marked?: boolean }) {
  return parts.map((part, i) =>
    part.bold ? (
      <strong
        key={i}
        className={
          marked
            ? "-mx-[0.12em] rounded-[0.3em] bg-muted px-[0.12em] font-semibold text-foreground box-decoration-clone"
            : "font-semibold text-foreground"
        }
      >
        {part.text}
      </strong>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}
