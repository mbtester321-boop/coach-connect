"use client";

import { useState } from "react";
import { Field, inputClass, mutedClass } from "@/components/ui";
import {
  coachShare,
  MAX_PRICE_CENTS,
  MIN_PRICE_CENTS,
  PLATFORM_FEE_PERCENT,
} from "@/lib/pricing";
import { formatPrice } from "@/lib/utils";

/** The monthly price, with what the coach will actually receive. */
export default function PriceField() {
  const [price, setPrice] = useState("");
  const cents = Math.round(Number(price) * 100);
  const valid = cents >= MIN_PRICE_CENTS && cents <= MAX_PRICE_CENTS;

  return (
    <div>
      <Field label="Monthly price (USD)">
        <input
          name="price"
          type="number"
          required
          min={(MIN_PRICE_CENTS / 100).toFixed(2)}
          max={(MAX_PRICE_CENTS / 100).toFixed(2)}
          step="0.01"
          placeholder="19.99"
          onChange={(event) => setPrice(event.target.value)}
          className={inputClass}
        />
      </Field>
      <p className={`mt-1.5 ${mutedClass}`} aria-live="polite">
        {valid ? (
          <>
            Athletes pay {formatPrice(cents)} a month. You get{" "}
            <strong>{formatPrice(coachShare(cents))}</strong> after the {PLATFORM_FEE_PERCENT}%
            CoachConnect fee.
          </>
        ) : (
          `CoachConnect keeps ${PLATFORM_FEE_PERCENT}% of each payment. The minimum is ${formatPrice(MIN_PRICE_CENTS)}.`
        )}
      </p>
    </div>
  );
}
