import type { Metadata } from "next";
import Link from "next/link";
import { Flag, Users, Wallet } from "lucide-react";
import { Suspense } from "react";
import ActionForm from "@/components/ActionForm";
import {
  cardClass,
  Field,
  inputClass,
  Loading,
  mutedClass,
  Notice,
  PageShell,
} from "@/components/ui";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatMonthly } from "@/lib/pricing";
import { pluralize } from "@/lib/utils";
import { createPlan, updateProfile } from "./actions";
import PriceField from "./PriceField";

export const metadata: Metadata = { title: "Coach Dashboard" };

export default function CoachPage() {
  return (
    <PageShell>
      <h1 className="text-3xl font-bold tracking-tight">Coach Dashboard</h1>
      <div className="mt-8">
        <Suspense fallback={<Loading />}>
          <Dashboard />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Dashboard() {
  const viewer = await requireCoach();
  const supabase = await createClient();
  const [profile, plans, unread, reports] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, specialty, bio, payouts_ready")
      .eq("id", viewer.id)
      .single(),
    supabase
      .from("plans")
      // plan_purchases(count) would need access to every column of that table.
      .select("id, title, price_cents, is_published, workouts(count), plan_purchases(id)")
      .eq("coach_id", viewer.id)
      .eq("plan_purchases.status", "completed")
      .order("created_at", { ascending: false }),
    supabase
      .from("messages")
      .select("id")
      .eq("coach_id", viewer.id)
      .neq("sender_id", viewer.id)
      .is("read_at", null),
    // Row Level Security limits this to reports on the coach's own plans.
    supabase.from("video_reports").select("id").eq("status", "open"),
  ]);
  if (profile.error) throw profile.error;
  if (plans.error) throw plans.error;
  if (unread.error) throw unread.error;
  if (reports.error) throw reports.error;

  const athleteCount = plans.data.reduce(
    (total, plan) => total + plan.plan_purchases.length,
    0,
  );

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
      <section>
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <Link
            href="/coach/athletes"
            className={`${cardClass} flex items-center gap-4 transition-colors hover:border-indigo-400`}
          >
            <Users className="size-6 shrink-0 text-indigo-600" aria-hidden />
            <span>
              <span className="block font-semibold">Your athletes</span>
              <span className={mutedClass}>
                {pluralize(athleteCount, "enrollment")}
                {unread.data.length > 0 && ` · ${pluralize(unread.data.length, "new message")}`}
              </span>
            </span>
          </Link>
          <Link
            href="/coach/reports"
            className={`${cardClass} flex items-center gap-4 transition-colors hover:border-indigo-400`}
          >
            <Flag
              className={`size-6 shrink-0 ${reports.data.length ? "text-red-500" : "text-indigo-600"}`}
              aria-hidden
            />
            <span>
              <span className="block font-semibold">Video reports</span>
              <span className={mutedClass}>
                {reports.data.length
                  ? `${pluralize(reports.data.length, "report")} to review`
                  : "Nothing to review"}
              </span>
            </span>
          </Link>
          <Link
            href="/coach/earnings"
            className={`${cardClass} flex items-center gap-4 transition-colors hover:border-indigo-400`}
          >
            <Wallet className="size-6 shrink-0 text-indigo-600" aria-hidden />
            <span>
              <span className="block font-semibold">Earnings</span>
              <span className={mutedClass}>
                {profile.data.payouts_ready ? "Balance and withdrawals" : "Set up payouts"}
              </span>
            </span>
          </Link>
        </div>
        {!profile.data.payouts_ready && plans.data.some((plan) => plan.is_published) && (
          <div className="mb-8">
            <Notice tone="info">
              Athletes can&apos;t subscribe to your plans until you{" "}
              <Link href="/coach/earnings" className="underline">
                set up payouts
              </Link>
              .
            </Notice>
          </div>
        )}
        <h2 className="text-xl font-semibold">Your training plans</h2>
        {plans.data.length === 0 ? (
          <p className={`mt-4 ${cardClass} ${mutedClass}`}>
            No plans yet. Create your first one to start adding workouts.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {plans.data.map((plan) => (
              <li key={plan.id}>
                <Link
                  href={`/coach/plans/${plan.id}`}
                  className={`${cardClass} flex items-center justify-between gap-4 transition-colors hover:border-indigo-400`}
                >
                  <span className="min-w-0">
                    <span className="font-semibold">{plan.title}</span>
                    {!plan.is_published && (
                      <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium dark:bg-slate-700">
                        Draft
                      </span>
                    )}
                    <span className={`mt-1 block ${mutedClass}`}>
                      {pluralize(plan.workouts[0]?.count ?? 0, "workout")} ·{" "}
                      {pluralize(plan.plan_purchases.length, "athlete")}{" "}
                      enrolled
                    </span>
                  </span>
                  <span className="font-semibold">{formatMonthly(plan.price_cents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="space-y-8">
        <section className={cardClass}>
          <h2 className="mb-4 text-lg font-semibold">Create New Plan</h2>
          <ActionForm
            action={createPlan}
            submitLabel="Create plan"
            successMessage="Plan created."
            resetOnSuccess
          >
            <Field label="Title">
              <input name="title" required maxLength={120} className={inputClass} />
            </Field>
            <Field label="Description">
              <textarea name="description" rows={3} maxLength={500} className={inputClass} />
            </Field>
            <PriceField />
            <label className="flex items-center gap-2 text-sm">
              <input name="is_published" type="checkbox" defaultChecked />
              Publish so athletes can subscribe
            </label>
          </ActionForm>
        </section>

        <section className={cardClass}>
          <h2 className="mb-4 text-lg font-semibold">Public profile</h2>
          <ActionForm
            action={updateProfile}
            submitLabel="Save profile"
            successMessage="Profile saved."
          >
            <Field label="Display name">
              <input
                name="full_name"
                required
                maxLength={100}
                defaultValue={profile.data.full_name ?? ""}
                className={inputClass}
              />
            </Field>
            <Field label="Specialty">
              <input
                name="specialty"
                maxLength={100}
                defaultValue={profile.data.specialty ?? ""}
                className={inputClass}
              />
            </Field>
            <Field label="Bio">
              <textarea
                name="bio"
                rows={4}
                maxLength={1000}
                defaultValue={profile.data.bio ?? ""}
                className={inputClass}
              />
            </Field>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
