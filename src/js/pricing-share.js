// The trip builder lives in the URL: ?plan= holds a tiny base64url JSON with
// ids only, so a link can carry a whole itinerary between people.
import { LODGING, PLACES, RHYTHMS } from "./pricing-data.js";

const PARAM = "plan";
const VERSION = 1;
const DAYS_MIN = 1;
const DAYS_MAX = 14;
const BUDGET_MIN = 10000;
const BUDGET_MAX = 150000;

const has = (map, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(map, key);

const wholeNumber = (value, min, max) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : null;
};

const encode = (plan) =>
  btoa(JSON.stringify(plan)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const decode = (value) => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(padded + "=".repeat((4 - (padded.length % 4)) % 4)));
};

export function normalizePlan(raw) {
  if (!raw || raw.v !== VERSION || !has(LODGING, raw.l)) return null;
  if (raw.m === "days") {
    const days = wholeNumber(raw.d, DAYS_MIN, DAYS_MAX);
    if (days === null || !has(PLACES, raw.p) || !has(RHYTHMS, raw.r)) return null;
    return { v: VERSION, m: "days", d: days, l: raw.l, p: raw.p, r: raw.r };
  }
  if (raw.m === "budget") {
    const budget = wholeNumber(raw.b, BUDGET_MIN, BUDGET_MAX);
    if (budget === null) return null;
    return { v: VERSION, m: "budget", b: budget, l: raw.l };
  }
  return null;
}

export function readPlan(search = window.location.search) {
  const value = new URLSearchParams(search).get(PARAM);
  if (!value || value.length > 240) return null;
  try {
    return normalizePlan(decode(value));
  } catch {
    return null;
  }
}

export const planFromDays = (trip) => ({
  v: VERSION,
  m: "days",
  d: trip.days,
  l: trip.lodging,
  p: trip.place,
  r: trip.rhythm,
});

export const planFromBudget = (trip) => ({
  v: VERSION,
  m: "budget",
  b: trip.budget,
  l: trip.lodging,
});

export function planUrl(plan, href = window.location.href) {
  const url = new URL(href);
  url.searchParams.set(PARAM, encode(plan));
  url.hash = "";
  return url.toString();
}
