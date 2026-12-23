import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { cardClass, mutedClass, Notice, PageShell } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import GoogleButton from "./GoogleButton";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <PageShell>
      <div className={`${cardClass} mx-auto mt-10 max-w-md space-y-5`}>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome to CoachConnect
          </h1>
          <p className={`mt-1 ${mutedClass}`}>
            Sign in or create an account. New here? You&apos;ll choose whether
            you&apos;re a coach or an athlete next.
          </p>
        </div>
        <Suspense>
          <LoginStatus searchParams={searchParams} />
        </Suspense>
        <GoogleButton />
      </div>
    </PageShell>
  );
}

/** Sends signed-in users onwards and explains a failed sign-in. */
async function LoginStatus({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.role ? `/${viewer.role}` : "/onboarding");

  const { error } = await searchParams;
  return error ? (
    <Notice tone="error">We couldn&apos;t sign you in. Please try again.</Notice>
  ) : null;
}
