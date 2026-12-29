/**
 * All business rules live here. This is the only file you edit when the
 * restaurant changes — opening hours, capacity, how long a table is held.
 */

/**
 * Opening hours per weekday. 0 = Sunday, 1 = Monday, ... 6 = Saturday.
 * Once the Google Business Profile is connected (see hours.ts) these are only
 * the fallback for when Google can't be reached.
 */
export const OPENING_HOURS: Record<number, { open: string; close: string } | null> = {
  0: { open: "13:00", close: "21:00" }, // nedjelja
  1: null,                              // ponedjeljak — zatvoreno
  2: { open: "13:00", close: "21:00" }, // utorak
  3: { open: "13:00", close: "21:00" }, // srijeda
  4: { open: "13:00", close: "21:00" }, // četvrtak
  5: { open: "13:00", close: "21:00" }, // petak
  6: { open: "13:00", close: "21:00" }, // subota
};

/** Guests pick a time every this many minutes. */
export const SLOT_MINUTES = 30;

/** How long a reservation lasts in Google Calendar (and how long a ZATVORENO block must stay clear). */
export const DURATION_MINUTES = 60;

/**
 * A time slot is marked taken once this many guests (or more) are booked in it.
 * Only that slot closes — e.g. 4 guests at 12:30 closes 12:30, but 13:00 stays open.
 */
export const SLOT_FULL_AT_GUESTS = 4;

/** Party sizes above this must call — the form says so. */
export const MAX_PARTY_SIZE = 12;

/** A booking must be at least this many minutes in the future. */
export const MIN_LEAD_MINUTES = 60;

/** How far ahead the calendar opens. */
export const MAX_DAYS_AHEAD = 60;

/**
 * An all-day or timed event whose title starts with this word closes the
 * restaurant for that period — your escape hatch for private parties and
 * holidays, set straight from the Google Calendar app on your phone.
 */
export const BLOCK_KEYWORD = "ZATVORENO";

/** Marks events this app created, so manual entries are never counted twice. */
export const APP_TAG = "madre-reservations";

/** Public site address for links in emails. Netlify's own URL variable wins when set (e.g. a custom domain). */
export const SITE_URL = "https://madre-bistro.com";

export const RESTAURANT = {
  name: "Madre Bistro",
  phone: "+385953545315",
  phoneDisplay: "+385 95 35 45 315",
  email: "madre.split@gmail.com",
  address: "Ulica kralja Zvonimira 12, 21000 Split",
};

/**
 * Bookings made with the restaurant's own address are staff logging a phone call
 * or walk-in: no duplicate check, no emails, phone optional.
 */
export function isStaffEmail(email: string): boolean {
  return email.trim().toLowerCase() === RESTAURANT.email;
}

/** Secrets the app cannot run without. */
export const REQUIRED_ENV = [
  "GOOGLE_CLIENT_EMAIL",
  "GOOGLE_PRIVATE_KEY",
  "GOOGLE_CALENDAR_ID",
] as const;

/** Which required variables are unset — empty array means we're good to go. */
export function missingEnv(): string[] {
  return REQUIRED_ENV.filter((name) => !process.env[name]);
}

/** Throws at boot if a required secret is missing, instead of failing per request. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}
