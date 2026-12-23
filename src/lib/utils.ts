const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatPrice = (cents: number) => usd.format(cents / 100);

export const pluralize = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export const byOrder = (
  a: { order_index: number },
  b: { order_index: number },
) => a.order_index - b.order_index;

/** Reads a trimmed text field from a submitted form. */
export const formText = (form: FormData, name: string, maxLength: number) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
};

/** What every Server Action returns when it does not redirect. */
export type ActionResult = { error?: string };
