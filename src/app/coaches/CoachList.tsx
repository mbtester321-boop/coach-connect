"use client";

import Link from "next/link";
import { useState } from "react";
import { cardClass, inputClass, mutedClass, secondaryButtonClass } from "@/components/ui";
import { formatMonthly } from "@/lib/pricing";
import { pluralize } from "@/lib/utils";

type Coach = {
  id: string;
  name: string;
  specialty: string;
  bio: string;
  plans: { id: string; title: string; priceCents: number; workoutCount: number }[];
};

export default function CoachList({ coaches }: { coaches: Coach[] }) {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const matches = coaches.filter((coach) =>
    [coach.name, coach.specialty, ...coach.plans.map((plan) => plan.title)].some(
      (value) => value.toLowerCase().includes(term),
    ),
  );

  return (
    <>
      <input
        type="search"
        aria-label="Search coaches"
        placeholder="Search by coach, specialty or plan"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className={`${inputClass} max-w-md`}
      />
      {matches.length === 0 && (
        <p className={mutedClass}>
          {term ? "No coaches match your search." : "No coaches have joined yet."}
        </p>
      )}
      <ul className="grid gap-5 md:grid-cols-2">
        {matches.map((coach) => (
          <li key={coach.id} className={`${cardClass} flex flex-col`}>
            <h2 className="text-lg font-semibold">{coach.name}</h2>
            {coach.specialty && (
              <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                {coach.specialty}
              </p>
            )}
            {coach.bio && <p className={`mt-2 line-clamp-3 ${mutedClass}`}>{coach.bio}</p>}
            <ul className="my-4 flex-1 space-y-2 text-sm">
              {coach.plans.length === 0 && (
                <li className={mutedClass}>No plans available yet.</li>
              )}
              {coach.plans.map((plan) => (
                <li key={plan.id} className="flex justify-between gap-4">
                  <span>
                    {plan.title}{" "}
                    <span className="text-slate-500">
                      ({pluralize(plan.workoutCount, "workout")})
                    </span>
                  </span>
                  <span className="font-semibold">{formatMonthly(plan.priceCents)}</span>
                </li>
              ))}
            </ul>
            <Link href={`/coaches/${coach.id}`} className={secondaryButtonClass}>
              View coach
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
