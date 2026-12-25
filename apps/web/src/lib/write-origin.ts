/** The IDs in `EXTENSION_IDS`, which are apart by commas or spaces. */
export function extensionIds(setting: string | undefined): string[] {
  return (setting ?? "").split(/[\s,]+/).filter(Boolean);
}

/**
 * Whether a request that changes something may come from `origin`: only from
 * Flumii itself, at `flumiiUrl`, or from the Extension by one of its `ids`.
 * A request that does not say where it comes from may not.
 */
export function mayWriteFrom(
  origin: string | null,
  { flumiiUrl, ids }: { flumiiUrl: string | undefined; ids: string[] },
): boolean {
  if (!origin) return false;
  if (flumiiUrl && origin === new URL(flumiiUrl).origin) return true;
  return ids.some((id) => origin === `chrome-extension://${id}`);
}
