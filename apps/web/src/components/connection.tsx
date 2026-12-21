"use client";

import { useEffect, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Registers public/sw.js, which only shows a "no connection" page when a page
 * is opened offline. Flumii has no offline mode.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => {
        // Without the worker the browser shows its own offline page; nothing more.
      });
  }, []);
  return null;
}

function subscribeToConnection(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/**
 * Tells the Learner, in plain Vietnamese, that the connection is gone, so a
 * study step that then fails makes sense. It goes away once they are back
 * online.
 */
export function OfflineNotice() {
  const online = useSyncExternalStore(
    subscribeToConnection,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <Alert className="pointer-events-auto max-w-md shadow-lg">
        <WifiOff />
        <AlertTitle>Mất kết nối mạng</AlertTitle>
        <AlertDescription>
          Flumii cần Internet để học. Hãy kết nối lại để tiếp tục.
        </AlertDescription>
      </Alert>
    </div>
  );
}
