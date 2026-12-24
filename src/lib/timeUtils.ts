export type Meridiem = "AM" | "PM";

export interface TwelveHourTime {
  hour: string;
  minute: string;
  meridiem: Meridiem;
}

export const HOURS_12 = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
] as const;

export const MINUTES_60 = Array.from({ length: 60 }, (_, index) =>
  String(index).padStart(2, "0"),
);

export function formatTwelveHourTime(
  hour: string,
  minute: string,
  meridiem: Meridiem,
): string {
  return `${hour.padStart(2, "0")}:${minute.padStart(2, "0")} ${meridiem}`;
}

export function to24HourParts(
  hour: string,
  minute: string,
  meridiem: Meridiem,
): { hours: number; minutes: number } | null {
  const h = Number(hour);
  const m = Number(minute);
  if (
    !Number.isInteger(h) ||
    h < 1 ||
    h > 12 ||
    !Number.isInteger(m) ||
    m < 0 ||
    m > 59
  ) {
    return null;
  }

  let hours24 = h % 12;
  if (meridiem === "PM") {
    hours24 += 12;
  }
  return { hours: hours24, minutes: m };
}

export function parseTwelveHourTime(raw: string): TwelveHourTime | null {
  const match = raw.match(/\b(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)\b/i);
  if (!match) return null;
  return {
    hour: match[1].padStart(2, "0"),
    minute: match[2],
    meridiem: match[3].toUpperCase() as Meridiem,
  };
}

export function extractTimeFromNotes(notes: string): TwelveHourTime | null {
  if (!notes) return null;
  const match = notes.match(/Time:\s*(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)/i);
  if (!match) return null;
  return {
    hour: match[1].padStart(2, "0"),
    minute: match[2],
    meridiem: match[3].toUpperCase() as Meridiem,
  };
}

export function formatTimeNote(time: TwelveHourTime): string {
  return `Time: ${formatTwelveHourTime(time.hour, time.minute, time.meridiem)}`;
}

export function dateToTwelveHourTime(date: Date): TwelveHourTime | null {
  if (Number.isNaN(date.getTime())) return null;
  const h24 = date.getHours();
  const meridiem: Meridiem = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    hour: String(h12).padStart(2, "0"),
    minute: String(date.getMinutes()).padStart(2, "0"),
    meridiem,
  };
}

export function formatTime12Hr(date: Date): string {
  if (Number.isNaN(date.getTime())) return "";
  const parts = dateToTwelveHourTime(date);
  if (!parts) return "";
  return formatTwelveHourTime(parts.hour, parts.minute, parts.meridiem);
}

export function formatDateTime12Hr(isoOrDate: string | Date): string {
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) {
    return typeof isoOrDate === "string" ? isoOrDate : "";
  }
  const datePart = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timePart = formatTime12Hr(date);
  return `${datePart} · ${timePart}`;
}
