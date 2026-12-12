import { formatSignedCompactMinor } from "@treasury-ops/shared";

/**
 * Formats integer paise values for compact Recharts Y-axis ticks without
 * trailing `.00` or spaces before unit suffixes (preventing SVG line-wraps
 * and left-edge clipping).
 */
export function formatChartAxisMinor(value: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  const rounded = Math.round(value);
  if (rounded === 0) return "₹0";
  return formatSignedCompactMinor(rounded)
    .replace(/\.00(?=$|\s)/, "")
    .replace(/(\.\d)0(?=\s)/, "$1")
    .replace(" L", "L")
    .replace(" Cr", "Cr");
}
