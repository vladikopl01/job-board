"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const local = () => true;
const initial = () => false;

export function LocalDateText({ value, dateOnly = false }: { value: string; dateOnly?: boolean }) {
  // Hydrate with the same locale and time zone as the server before reading the browser defaults.
  const hydrated = useSyncExternalStore(subscribe, local, initial);
  const date = new Date(value);
  const locale = hydrated ? undefined : "en-US";
  const options = hydrated ? undefined : { timeZone: "UTC" };
  return dateOnly ? date.toLocaleDateString(locale, options) : date.toLocaleString(locale, options);
}
