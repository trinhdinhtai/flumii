import { ArrowRight, CheckIcon, XIcon } from "lucide-react";
import { BoldText } from "@/components/bold-text";
import type { ExplanationBlock } from "@flumii/core/grammar-text";
import { cn } from "@/lib/utils";

/**
 * The blocks of one step of a Grammar Lesson's explanation, as a Learner
 * reads them. `flat` sets them inside a card, as the Định nghĩa: tables and
 * patterns lose their own box, since a card in a card is one too many,
 * and paragraphs read a size up. A mistake shows struck through beside
 * a cross, its correction under it beside a tick.
 */
export function ExplanationBlocks({ blocks, flat = false }: { blocks: ExplanationBlock[]; flat?: boolean }) {
  return blocks.map((block, i) => {
    switch (block.kind) {
      case "paragraph":
        return (
          <p
            key={i}
            className={cn(
              "max-w-prose text-pretty whitespace-pre-line",
              flat ? "text-lg leading-8" : "text-base leading-7",
            )}
          >
            <BoldText parts={block.parts} />
          </p>
        );
      case "list":
        return (
          <ul key={i} className="flex max-w-prose flex-col gap-2 text-base leading-7">
            {block.items.map((item, j) => (
              <li key={j} className="flex gap-3">
                <span aria-hidden className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                <span className="text-pretty">
                  <BoldText parts={item} />
                </span>
              </li>
            ))}
          </ul>
        );
      case "pairs":
        return (
          <dl
            key={i}
            className={cn(
              "flex flex-col sm:grid sm:w-fit sm:max-w-full sm:grid-cols-[minmax(0,max-content)_auto_minmax(4.5rem,max-content)]",
              !flat && "overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10",
            )}
          >
            {block.rows.map((row, j) => (
              <div
                key={j}
                className={cn(
                  "flex flex-col gap-0.5 border-t py-3 first:border-t-0 sm:col-span-3 sm:grid sm:grid-cols-subgrid sm:items-center sm:gap-x-5 sm:gap-y-0",
                  flat ? "first:pt-0 last:pb-0" : "px-4 md:px-5",
                )}
              >
                <dt className="text-sm leading-6 text-pretty text-muted-foreground sm:text-base sm:text-foreground">
                  <BoldText parts={row.left} />
                </dt>
                <ArrowRight aria-hidden className="hidden size-4 text-muted-foreground/70 sm:block" />
                <dd className="text-lg leading-7 font-medium tracking-tight" lang="en">
                  <BoldText parts={row.right} marked />
                </dd>
              </div>
            ))}
          </dl>
        );
      case "formula":
        return (
          <figure
            key={i}
            className={cn("flex flex-col gap-2", !flat && "rounded-xl bg-card px-5 py-4 ring-1 ring-foreground/10 md:px-6")}
          >
            <figcaption className="text-xs font-medium text-muted-foreground">{flat ? "Cấu trúc" : "Mẫu câu"}</figcaption>
            <p lang="en" className="text-lg leading-9 tracking-tight whitespace-pre-line md:text-xl">
              <BoldText parts={block.parts} marked />
            </p>
          </figure>
        );
      case "mistakes":
        return (
          <ul
            key={i}
            className={cn("flex flex-col divide-y", !flat && "rounded-xl bg-card ring-1 ring-foreground/10")}
          >
            {block.rows.map((row, j) => (
              <li key={j} className={cn("flex flex-col gap-1.5 py-3.5", flat ? "first:pt-0 last:pb-0" : "px-4 md:px-5")}>
                <p className="flex items-start gap-3 text-base leading-7">
                  <XIcon aria-hidden className="mt-1.5 size-4 shrink-0 text-destructive" />
                  <span className="sr-only">Sai: </span>
                  <del lang="en" className="text-pretty text-muted-foreground decoration-destructive/50">
                    <BoldText parts={row.wrong} />
                  </del>
                </p>
                {row.right && (
                  <p className="flex items-start gap-3 text-base leading-7">
                    <CheckIcon aria-hidden className="mt-1.5 size-4 shrink-0 text-foreground" />
                    <span className="sr-only">Đúng: </span>
                    <span lang="en" className="text-pretty">
                      <BoldText parts={row.right} marked />
                    </span>
                  </p>
                )}
                {row.why && (
                  <p className="pl-7 text-sm leading-6 text-pretty text-muted-foreground">
                    <BoldText parts={row.why} />
                  </p>
                )}
              </li>
            ))}
          </ul>
        );
    }
  });
}
