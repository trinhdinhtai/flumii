"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { pageViewAddress } from "@/lib/page-view";

const withoutPrivateParts = (event: BeforeSendEvent) => ({ ...event, url: pageViewAddress(event.url) });

/** Counts page views with Vercel Web Analytics, which sets no cookie. */
export function PageViews() {
  return <Analytics beforeSend={withoutPrivateParts} />;
}
