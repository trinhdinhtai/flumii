/**
 * Where Flumii is for a build: this machine for `wxt` (dev), production for
 * `wxt build`. `FLUMII_ORIGIN` points either at another address. The only
 * place the address is set: the manifest's permission and every request use it.
 */
export function flumiiOrigin(mode: string): string {
  const address =
    process.env.FLUMII_ORIGIN ||
    (mode === "development" ? "http://localhost:3000" : "https://flumii.app");
  return new URL(address).origin;
}
