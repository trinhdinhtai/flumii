import { robotsFor, SITE_ORIGIN } from "@/lib/search-engines";

export default function robots() {
  return robotsFor(SITE_ORIGIN);
}
