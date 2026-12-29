/**
 * Opening hours from the Google Business Profile, so they are edited in one place.
 *
 * Optional: until the GOOGLE_BUSINESS_* variables are set, or whenever Google
 * can't be reached, OPENING_HOURS in config.ts applies instead.
 */

import { OAuth2Client } from "google-auth-library";
import { OPENING_HOURS } from "./config.js";
import { weekdayOf } from "./time.js";

/** One stretch of being open, "HH:MM" to "HH:MM". "24:00" is midnight at the end of the day. */
export type Period = { open: string; close: string };

/** Google leaves out zero values, so 00:00 arrives as {}. */
type TimeOfDay = { hours?: number; minutes?: number };
type GoogleDate = { year: number; month: number; day: number };

export type BusinessHours = {
  regularHours?: {
    periods?: { openDay: string; openTime?: TimeOfDay; closeDay: string; closeTime?: TimeOfDay }[];
  };
  specialHours?: {
    specialHourPeriods?: {
      startDate: GoogleDate;
      endDate?: GoogleDate;
      openTime?: TimeOfDay;
      closeTime?: TimeOfDay;
      closed?: boolean;
    }[];
  };
};

const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const CACHE_MS = 5 * 60_000;
const TIMEOUT_MS = 4_000;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function hhmm(t: TimeOfDay = {}): string {
  return `${pad(t.hours ?? 0)}:${pad(t.minutes ?? 0)}`;
}

function iso(d: GoogleDate): string {
  return `${d.year}-${pad(d.month)}-${pad(d.day)}`;
}

/** Hours from config.ts. */
export function defaultHours(dateStr: string): Period[] {
  const hours = OPENING_HOURS[weekdayOf(dateStr)];
  return hours ? [hours] : [];
}

/** Hours for one date: special hours replace the regular ones. Empty means closed. */
export function hoursFromGoogle(dateStr: string, data: BusinessHours): Period[] {
  const special = (data.specialHours?.specialHourPeriods ?? []).filter((p) => iso(p.startDate) === dateStr);
  if (special.some((p) => p.closed)) return [];

  const periods =
    special.length > 0
      ? special.map((p) => ({
          open: hhmm(p.openTime),
          // Closing after midnight: tables are only offered until the day ends.
          close: p.endDate && iso(p.endDate) !== dateStr ? "24:00" : hhmm(p.closeTime),
        }))
      : (data.regularHours?.periods ?? [])
          .filter((p) => p.openDay === DAYS[weekdayOf(dateStr)])
          .map((p) => ({
            open: hhmm(p.openTime),
            close: p.closeDay !== p.openDay ? "24:00" : hhmm(p.closeTime),
          }));

  return periods.sort((a, b) => a.open.localeCompare(b.open));
}

/** Reused across warm invocations. */
let client: OAuth2Client | null = null;
let cached: { data: BusinessHours; at: number } | null = null;

async function fetchBusinessHours(location: string): Promise<BusinessHours> {
  if (!client) {
    client = new OAuth2Client({
      clientId: process.env.GOOGLE_BUSINESS_CLIENT_ID,
      clientSecret: process.env.GOOGLE_BUSINESS_CLIENT_SECRET,
    });
    client.setCredentials({ refresh_token: process.env.GOOGLE_BUSINESS_REFRESH_TOKEN });
  }
  const { token } = await client.getAccessToken();
  const res = await fetch(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${location}?readMask=regularHours,specialHours`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error(`Google Business Profile ${res.status}: ${(await res.text()).slice(0, 400)}`);

  const data: BusinessHours = await res.json();
  // Without regular hours every day would look closed — treat it as a failed read.
  if (!data.regularHours?.periods?.length) throw new Error("Google Business Profile returned no regular hours");
  return data;
}

/** Rejects instead of keeping a guest waiting on Google. */
async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Google Business Profile timed out")), TIMEOUT_MS);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** When the restaurant is open on a date. Never throws. */
export async function openingHours(dateStr: string): Promise<Period[]> {
  const location = process.env.GOOGLE_BUSINESS_LOCATION; // "locations/123..."
  const configured =
    location &&
    process.env.GOOGLE_BUSINESS_CLIENT_ID &&
    process.env.GOOGLE_BUSINESS_CLIENT_SECRET &&
    process.env.GOOGLE_BUSINESS_REFRESH_TOKEN;
  if (!configured) return defaultHours(dateStr);

  if (!cached || Date.now() - cached.at > CACHE_MS) {
    try {
      cached = { data: await withTimeout(fetchBusinessHours(location)), at: Date.now() };
    } catch (error) {
      console.error("Opening hours from Google failed, using the last known ones:", error);
    }
  }
  return cached ? hoursFromGoogle(dateStr, cached.data) : defaultHours(dateStr);
}
