"use client";

import { createContext, use, useState, type ComponentProps, type ReactNode, type RefObject } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { FadeScrollArea } from "@/components/fade-scroll-area";
import { useTouchLayout } from "@/hooks/use-touch-layout";
import { cn } from "@/lib/utils";

/** What the parts render as: a dialog, a confirming alert dialog, or a drawer. */
type Kind = "dialog" | "alert" | "drawer";

const KindContext = createContext<Kind>("dialog");

/**
 * A dialog that on phones and upright tablets rises from the bottom as a
 * drawer instead, within reach of a thumb, as Chọn kiểu học does. With
 * `alert` it is an alert dialog on larger screens, for confirmations that
 * a click outside should not put away. `onOpenChange` may call
 * `details.cancel()` to stay open, which also puts a swiped drawer back.
 *
 * With `open` given it stays what it opened as: turning a tablet would else
 * swap the drawer for a dialog, and what was typed in it would be lost.
 */
export function ResponsiveDialog({
  alert = false,
  open,
  onOpenChange,
  children,
}: {
  alert?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean, details: { cancel: () => void }) => void;
  children: ReactNode;
}) {
  const touchNow = useTouchLayout();
  const [touch, setTouch] = useState(touchNow);
  if (!open && touch !== touchNow) setTouch(touchNow);
  const kind: Kind = touch ? "drawer" : alert ? "alert" : "dialog";
  const Root = { dialog: Dialog, alert: AlertDialog, drawer: Drawer }[kind];
  return (
    <KindContext value={kind}>
      <Root open={open} onOpenChange={onOpenChange} {...(touch && { showSwipeHandle: true })}>
        {children}
      </Root>
    </KindContext>
  );
}

export function ResponsiveDialogTrigger(
  props: Omit<ComponentProps<typeof DialogTrigger>, "handle">,
) {
  const Trigger = { dialog: DialogTrigger, alert: AlertDialogTrigger, drawer: DrawerTrigger }[
    use(KindContext)
  ];
  return <Trigger {...props} />;
}

/**
 * The box itself. `className` is for the dialog only, such as its width;
 * the drawer spans the screen. Content that may be too tall for a phone or
 * a low laptop screen goes in a ResponsiveDialogBody, which scrolls while the header and the
 * footer stay put.
 */
export function ResponsiveDialogContent({
  className,
  finalFocus,
  children,
}: {
  className?: string;
  /** Where focus goes as it closes; to what opened it when left out. */
  finalFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const kind = use(KindContext);
  if (kind === "drawer") {
    return (
      <DrawerContent finalFocus={finalFocus}>
        {/* Does not scroll itself: a ResponsiveDialogBody does, between the header and footer. */}
        <div className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </DrawerContent>
    );
  }
  if (kind === "alert") {
    return (
      <AlertDialogContent className={className} finalFocus={finalFocus}>
        {children}
      </AlertDialogContent>
    );
  }
  return (
    // Never taller than the screen: a ResponsiveDialogBody scrolls instead.
    <DialogContent finalFocus={finalFocus} className={cn("flex max-h-[calc(100dvh-2rem)] flex-col", className)}>
      {children}
    </DialogContent>
  );
}

/**
 * What lies between the header and the footer. It scrolls when it is too
 * tall, with the shadcn scroll bar and ends that fade while more is hidden;
 * the header and footer stay put.
 */
export function ResponsiveDialogBody({ className, children }: { className?: string; children: ReactNode }) {
  return (
    // Out towards the edges, so the scroll bar sits there; the room above
    // and below keeps the fields' focus rings in view.
    <FadeScrollArea className="-mx-4 min-h-0 flex-1">
      <div className={cn("flex flex-col gap-4 px-4 py-1", className)}>{children}</div>
    </FadeScrollArea>
  );
}

export function ResponsiveDialogHeader({ className, ...props }: ComponentProps<"div">) {
  const kind = use(KindContext);
  if (kind === "drawer") return <DrawerHeader className={cn("p-0", className)} {...props} />;
  const Header = kind === "alert" ? AlertDialogHeader : DialogHeader;
  return <Header className={className} {...props} />;
}

export function ResponsiveDialogTitle(props: ComponentProps<typeof DialogTitle>) {
  const Title = { dialog: DialogTitle, alert: AlertDialogTitle, drawer: DrawerTitle }[
    use(KindContext)
  ];
  return <Title {...props} />;
}

export function ResponsiveDialogDescription(props: ComponentProps<typeof DialogDescription>) {
  const Description = {
    dialog: DialogDescription,
    alert: AlertDialogDescription,
    drawer: DrawerDescription,
  }[use(KindContext)];
  return <Description {...props} />;
}

/** The buttons; in a drawer they stand full width, the first in the code at the bottom. */
export function ResponsiveDialogFooter({ className, ...props }: ComponentProps<"div">) {
  const kind = use(KindContext);
  if (kind === "drawer") {
    return (
      <div
        className={cn("flex flex-col-reverse gap-2 pt-2 *:h-11 *:w-full *:text-base", className)}
        {...props}
      />
    );
  }
  const Footer = kind === "alert" ? AlertDialogFooter : DialogFooter;
  return <Footer className={className} {...props} />;
}

/** Closes the dialog or drawer, as Huỷ does. */
export function ResponsiveDialogClose(props: ComponentProps<typeof DialogClose>) {
  const Close = { dialog: DialogClose, alert: AlertDialogCancel, drawer: DrawerClose }[
    use(KindContext)
  ];
  return <Close {...props} />;
}
