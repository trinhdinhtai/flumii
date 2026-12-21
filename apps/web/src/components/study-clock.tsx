"use client";

import { useEffect } from "react";

/** How long after the last input a Learner still counts as studying. */
const IDLE_AFTER_MS = 60_000;
/** How many counted seconds the clock gathers before it reports them. */
const REPORT_EVERY_SECONDS = 30;
const INPUTS = ["pointerdown", "keydown", "touchstart", "wheel"] as const;

/**
 * Counts Study Time on a study screen and reports it (ADR 0011): a second
 * counts while the tab is shown and the Learner gave some input in the last
 * minute. Renders nothing; put it on every full-screen study screen.
 */
export function StudyClock() {
  useEffect(() => {
    let lastInput = Date.now();
    let counted = 0;

    const onInput = () => {
      lastInput = Date.now();
    };
    const report = () => {
      if (counted === 0) return;
      const seconds = counted;
      counted = 0;
      // keepalive lets the report finish while the page goes away.
      void fetch("/api/thoi-gian-hoc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seconds }),
        keepalive: true,
      }).catch(() => {});
    };
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastInput > IDLE_AFTER_MS) return;
      counted += 1;
      if (counted >= REPORT_EVERY_SECONDS) report();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") report();
    };

    const timer = window.setInterval(tick, 1000);
    for (const input of INPUTS) window.addEventListener(input, onInput, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", report);
    return () => {
      window.clearInterval(timer);
      for (const input of INPUTS) window.removeEventListener(input, onInput);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", report);
      report();
    };
  }, []);

  return null;
}
