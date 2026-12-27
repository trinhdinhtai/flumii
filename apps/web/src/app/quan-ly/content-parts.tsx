import { type ComponentProps, type ReactNode } from "react";
import { Check, EyeOff, PencilLine, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

/** The states every kind of content goes through. */
export type ContentState = "draft" | "published" | "hidden";

const STATES = {
  draft: { label: "Nháp", icon: PencilLine, variant: "outline", className: "border-foreground/25" },
  published: { label: "Đã đăng", icon: Check, variant: "secondary", className: "" },
  hidden: { label: "Đã ẩn", icon: EyeOff, variant: "ghost", className: "text-muted-foreground" },
} as const;

/** Whether Learners see it, told apart by icon and shape as well as words. */
export function StateBadge({ state }: { state: ContentState }) {
  const { label, icon: Icon, variant, className } = STATES[state];
  return (
    <Badge variant={variant} className={className}>
      <Icon data-icon="inline-start" aria-hidden />
      {label}
    </Badge>
  );
}

/** Marks what AI wrote. */
export function AiBadge() {
  return (
    <Badge variant="ghost" className="text-muted-foreground">
      <Sparkles data-icon="inline-start" aria-hidden />
      AI viết
    </Badge>
  );
}

/**
 * Short facts on one line, set apart by hairlines. Each hairline stands
 * before its fact, and the one that starts a line falls outside the box, so
 * facts that wrap leave none hanging.
 */
export function Facts({ items, className }: { items: ReactNode[]; className?: string }) {
  return (
    <div className={cn("overflow-hidden text-sm text-muted-foreground", className)}>
      <div className="-ml-3 flex flex-wrap gap-y-1">
        {items.filter(Boolean).map((item, i) => (
          <span
            key={i}
            className="relative mr-3 pl-3 tabular-nums before:absolute before:top-1/2 before:left-0 before:h-3.5 before:w-px before:-translate-y-1/2 before:bg-foreground/20"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

/** A page's name, state, facts and note, with what can be done to it beside them. */
export function PageHeading({
  title,
  state,
  facts,
  note,
  actions,
}: {
  title: ReactNode;
  state?: ContentState;
  facts?: ReactNode[];
  note?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
          {state && <StateBadge state={state} />}
        </div>
        {facts && <Facts items={facts} />}
        {note && <p className="max-w-prose text-sm text-pretty text-muted-foreground">{note}</p>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap items-start gap-2">{actions}</div>}
    </section>
  );
}

/** A white surface on the frost ground: a form, or one part of an editor. */
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5", className)}
      {...props}
    />
  );
}

/** Rows of one kind of content on a white surface. */
export function RowList({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "flex flex-col divide-y overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 *:transition-colors *:hover:bg-muted/60",
        className,
      )}
      {...props}
    />
  );
}

/** The link that fills a row of a RowList. */
export const ROW_LINK =
  "flex min-w-0 flex-1 items-center gap-4 px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset";

/**
 * A table on a white surface. On phones it keeps two columns, the name and
 * the state; the name's cell then says the rest in Facts.
 */
export function ContentTable({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
      <table className="w-full text-sm">{children}</table>
    </div>
  );
}

export function TableHead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b bg-muted/50 text-left whitespace-nowrap text-muted-foreground max-md:sr-only">
      <tr>{children}</tr>
    </thead>
  );
}

export function HeadCell({ className, ...props }: ComponentProps<"th">) {
  return <th scope="col" className={cn("px-4 py-2.5 font-medium", className)} {...props} />;
}

/** A row that its ROW_TITLE link covers, so all of it can be clicked. */
export function TableRow({ children }: { children: ReactNode }) {
  return (
    <tr className="relative border-t transition-colors first:border-t-0 hover:bg-muted/60 has-focus-visible:bg-muted/60">
      {children}
    </tr>
  );
}

/** A cell; `wide` ones are left out on phones, where Facts say the same. */
export function Cell({ wide = false, className, ...props }: ComponentProps<"td"> & { wide?: boolean }) {
  return <td className={cn("px-4 py-3", wide && "whitespace-nowrap max-md:hidden", className)} {...props} />;
}

export const ROW_TITLE =
  "line-clamp-2 font-medium text-pretty outline-none after:absolute after:inset-0 focus-visible:underline focus-visible:underline-offset-4 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset";

/** Nothing to list yet, or nothing a filter lets through. */
export function EmptyList({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <Empty className="border border-dashed py-12">
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}
