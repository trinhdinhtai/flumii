"use client";

import { useLayoutEffect, useState } from "react";

/**
 * A React key that changes each time the page holding it is hidden.
 *
 * With Cache Components, Next.js hides a page left for another rather
 * than unmounting it, keeping its state for when the Learner comes back.
 * State that only means something while the page is shown, such as a list
 * kept as it first came, goes under this key, so it starts afresh from
 * the latest props on the way back.
 */
export function useShownKey() {
  const [key, setKey] = useState(0);
  // Runs as the page is hidden, before the Learner can see stale state.
  useLayoutEffect(() => () => setKey((k) => k + 1), []);
  return key;
}
