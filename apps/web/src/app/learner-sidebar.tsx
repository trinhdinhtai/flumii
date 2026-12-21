"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

/** The cookie the shadcn sidebar keeps its state in. */
const COOKIE = "sidebar_state";
const CHANGE = "flumii:sidebar";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  return () => window.removeEventListener(CHANGE, onChange);
}

function isOpen() {
  return !document.cookie.split("; ").includes(`${COOKIE}=false`);
}

function setStoredOpen(open: boolean) {
  document.cookie = `${COOKIE}=${open}; path=/; max-age=${60 * 60 * 24 * 365}`;
  window.dispatchEvent(new Event(CHANGE));
}

/**
 * Whether the sidebar is open or closed, kept in a cookie:
 * /hoc and /tu-vung each have their own frame, so it has to outlive one.
 * The server renders it open; a closed sidebar closes as the page hydrates.
 */
export function LearnerSidebarProvider({ children }: { children: ReactNode }) {
  const open = useSyncExternalStore(subscribe, isOpen, () => true);
  return (
    <SidebarProvider open={open} onOpenChange={setStoredOpen}>
      {children}
    </SidebarProvider>
  );
}

/** Closes the sidebar and opens it again; also Ctrl B. */
export function SidebarToggle({ className }: { className?: string }) {
  const { open, toggleSidebar } = useSidebar();
  const label = open ? "Đóng thanh bên" : "Mở thanh bên";
  const Icon = open ? PanelLeftClose : PanelLeftOpen;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={label}
            aria-keyshortcuts="Control+B"
            onClick={toggleSidebar}
            className={cn("text-muted-foreground hover:text-foreground", className)}
          />
        }
      >
        <Icon aria-hidden className="size-5" />
      </TooltipTrigger>
      <TooltipContent side="right">
        {label}
        <KbdGroup aria-hidden>
          <Kbd>Ctrl</Kbd>
          <Kbd>B</Kbd>
        </KbdGroup>
      </TooltipContent>
    </Tooltip>
  );
}
