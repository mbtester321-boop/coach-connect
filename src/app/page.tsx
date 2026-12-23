import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CreditCard,
  Layers,
  Search,
  Sparkles,
  Users,
} from "lucide-react";

const athleteFeatures = [
  {
    icon: Search,
    title: "Browse real coaches",
    body: "Filter by sport, specialty, price and availability, then read the full plan details before you commit.",
  },
  {
    icon: CreditCard,
    title: "Subscribe to a plan",
    body: "Pay monthly for a coach's training plan and cancel any time. It lands in your dashboard right away.",
  },
  {
    icon: Layers,
    title: "Log supersets, weights and reps",
    body: "Tick off each set as you train. Supersets stay grouped, so your log mirrors exactly how the workout was written.",
  },
  {
    icon: BarChart3,
    title: "Watch the numbers move",
    body: "Volume, personal bests and week-over-week progress, charted automatically from the sets you log.",
  },
];

const coachFeatures = [
  {
    icon: CalendarCheck,
    title: "Build plans that sell",
    body: "Compose multi-week programmes from a reusable exercise library and publish them to your public profile.",
  },
  {
    icon: Sparkles,
    title: "Generate supersets with AI",
    body: "Describe the goal and the equipment on hand; get back a properly structured superset workout you can edit before it ships.",
  },
  {
    icon: Users,
    title: "Coach your whole roster",
    body: "See every athlete's logged sessions in one place and spot who is stalling before they tell you.",
  },
  {
    icon: CreditCard,
    title: "Get paid for the work",
    body: "Set your own pricing for one-off plans or recurring coaching, and keep the client relationship yours.",
  },
];

const steps = [
  {
    step: "01",
    title: "Create your account",
    body: "Sign up as an athlete or a coach — it takes about a minute.",
  },
  {
    step: "02",
    title: "Match up",
    body: "Athletes browse and subscribe to a plan. Coaches publish plans and build their roster.",
  },
  {
    step: "03",
    title: "Train and track",
    body: "Every superset, weight and rep gets logged, so progress is a fact, not a feeling.",
  },
];

export default function Home() {
  return (
    <main className="flex-1 bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-80 max-w-3xl rounded-full bg-indigo-500/20 blur-3xl dark:bg-indigo-500/10"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Sparkles className="size-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden />
              AI-assisted programming for coaches
            </p>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-balance sm:text-6xl">
              Great coaching,{" "}
              <span className="text-indigo-600 dark:text-indigo-400">
                properly tracked
              </span>
              .
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-pretty text-slate-600 dark:text-slate-300">
              CoachConnect is where athletes find a coach, subscribe to a training plan
              and log every superset — and where coaches build those plans,
              generate structured workouts with AI, and run their whole roster
              from one place.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-indigo-500 sm:w-auto"
              >
                Get Started
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/coaches"
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-300 px-6 py-3 text-base font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                Browse coaches
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Two audiences */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          {[
            {
              eyebrow: "For Athletes",
              heading: "Find a coach. Follow the plan. Log the work.",
              features: athleteFeatures,
              cta: "Get Started as an Athlete",
            },
            {
              eyebrow: "For Coaches",
              heading: "Write better programmes in a fraction of the time.",
              features: coachFeatures,
              cta: "Get Started as a Coach",
            },
          ].map((audience) => (
            <div
              key={audience.eyebrow}
              className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/60 p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900/40"
            >
              <p className="text-sm font-semibold tracking-wide text-indigo-600 uppercase dark:text-indigo-400">
                {audience.eyebrow}
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-balance sm:text-3xl">
                {audience.heading}
              </h2>

              <ul className="mt-8 flex-1 space-y-6">
                {audience.features.map((feature) => (
                  <li key={feature.title} className="flex gap-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400">
                      <feature.icon className="size-5" aria-hidden />
                    </span>
                    <div>
                      <h3 className="font-semibold">{feature.title}</h3>
                      <p className="mt-1 text-sm text-pretty text-slate-600 dark:text-slate-400">
                        {feature.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              <Link
                href="/login"
                className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                {audience.cta}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-center text-3xl font-bold tracking-tight">
            How it works
          </h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-3">
            {steps.map((item) => (
              <li key={item.step}>
                <p className="font-mono text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                  {item.step}
                </p>
                <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-pretty text-slate-600 dark:text-slate-400">
                  {item.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="rounded-2xl bg-indigo-600 px-6 py-14 text-center sm:px-12">
          <h2 className="text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl">
            Ready to train with intent?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-indigo-100">
            Join CoachConnect as an athlete or a coach and get your first plan
            moving today.
          </p>
          <Link
            href="/login"
            className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-base font-semibold text-indigo-700 transition-colors hover:bg-indigo-50"
          >
            Get Started
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
