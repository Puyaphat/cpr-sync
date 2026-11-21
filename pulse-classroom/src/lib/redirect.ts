/** Accept only same-site relative paths ("/join?code=123456"), never absolute or protocol-relative URLs. */
export function safeRedirect(v: unknown): string | undefined {
  return typeof v === "string" && v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : undefined;
}
