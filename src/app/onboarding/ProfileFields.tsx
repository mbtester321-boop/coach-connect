"use client";

import { useState } from "react";
import { Field, inputClass } from "@/components/ui";

const roles = [
  { value: "athlete", title: "Athlete", body: "Find a coach, subscribe to plans and log workouts." },
  { value: "coach", title: "Coach", body: "Build plans, set prices and sell them." },
];

export default function ProfileFields({ defaultName }: { defaultName: string }) {
  const [role, setRole] = useState("");

  return (
    <>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">I&apos;m joining as</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {roles.map((option) => (
            <label
              key={option.value}
              className="cursor-pointer rounded-xl border border-slate-300 p-4 has-checked:border-indigo-600 has-checked:bg-indigo-50 has-focus-visible:outline-2 has-focus-visible:outline-indigo-500 dark:border-slate-700 dark:has-checked:border-indigo-400 dark:has-checked:bg-indigo-950"
            >
              <input
                type="radio"
                name="role"
                value={option.value}
                required
                checked={role === option.value}
                onChange={() => setRole(option.value)}
                className="sr-only"
              />
              <span className="font-semibold">{option.title}</span>
              <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
                {option.body}
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-slate-500">You can&apos;t change this later.</p>
      </fieldset>
      <Field label="Display name">
        <input
          name="full_name"
          required
          maxLength={100}
          defaultValue={defaultName}
          autoComplete="name"
          className={inputClass}
        />
      </Field>
      {role === "coach" && (
        <Field label="Specialty">
          <input
            name="specialty"
            maxLength={100}
            placeholder="e.g. Hypertrophy, powerlifting"
            className={inputClass}
          />
        </Field>
      )}
      <Field label="Short bio">
        <textarea name="bio" rows={4} maxLength={1000} className={inputClass} />
      </Field>
    </>
  );
}
