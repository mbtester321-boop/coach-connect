"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Shows a date in the visitor's own time zone (UTC until the page hydrates). */
export default function LocalDate({
  value,
  withTime = false,
}: {
  value: string;
  /** Also show the time of day, e.g. for messages. */
  withTime?: boolean;
}) {
  const format = (timeZone?: string) =>
    new Date(value).toLocaleString("en-US", {
      dateStyle: "medium",
      ...(withTime ? { timeStyle: "short" } : {}),
      timeZone,
    });
  const label = useSyncExternalStore(
    subscribe,
    () => format(),
    () => format("UTC"),
  );
  return <time dateTime={value}>{label}</time>;
}
