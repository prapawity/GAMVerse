import type { BrowserFamily } from "@gammyverse/shared";

/** Only the kind of browser, never its version or the computer. */
export function browserFamily(userAgent: string): BrowserFamily {
  if (/Edg(e|A|iOS)?\//.test(userAgent)) return "edge";
  if (/Firefox\/|FxiOS\//.test(userAgent)) return "firefox";
  if (/OPR\/|SamsungBrowser\/|YaBrowser\//.test(userAgent)) return "other";
  if (/Chrome\/|CriOS\//.test(userAgent)) return "chrome";
  return /Safari\//.test(userAgent) ? "safari" : "other";
}
