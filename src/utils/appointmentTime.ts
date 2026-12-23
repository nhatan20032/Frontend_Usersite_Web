const pad = (n: number) => String(n).padStart(2, '0');

export const format24h = (minutes: number): string =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

export const format12h = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  return `${pad(h % 12 || 12)}:${pad(minutes % 60)} ${h < 12 ? 'AM' : 'PM'}`;
};

/**
 * Parse flexible time strings: "12:14", "12h14", "12.14", "1214",
 * "12:14 PM", "12h14 pm", "9h", "9 pm", "00:05", "23:59".
 * Returns minutes since midnight [0..1439] or NaN if invalid.
 */
export const parseFlexibleTime = (raw: string): number => {
  const s = raw.trim();
  if (!s) return NaN;

  const fullMatch = s.match(/^(\d{1,2})\s*[:hH.]\s*(\d{2})\s*(AM|PM)?$/i);
  const compactMatch = !fullMatch ? s.match(/^(\d{2})(\d{2})\s*(AM|PM)?$/i) : null;
  const hourOnlyMatch = !fullMatch && !compactMatch ? s.match(/^(\d{1,2})\s*(?:h|H)?\s*(AM|PM)?$/i) : null;

  let h = NaN;
  let m = 0;
  let ampm: string | undefined;

  if (fullMatch) {
    h = parseInt(fullMatch[1], 10);
    m = parseInt(fullMatch[2], 10);
    ampm = fullMatch[3]?.toUpperCase();
  } else if (compactMatch) {
    h = parseInt(compactMatch[1], 10);
    m = parseInt(compactMatch[2], 10);
    ampm = compactMatch[3]?.toUpperCase();
  } else if (hourOnlyMatch) {
    // Reject bare numbers without 'h' or AM/PM unless <= 23
    if (!/[hHamPM]/i.test(s)) return NaN;
    h = parseInt(hourOnlyMatch[1], 10);
    ampm = hourOnlyMatch[2]?.toUpperCase();
  } else {
    return NaN;
  }

  if (m < 0 || m > 59) return NaN;
  if (ampm) {
    if (h < 1 || h > 12) return NaN;
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
  } else if (h < 0 || h > 23) {
    return NaN;
  }

  return h * 60 + m;
};
