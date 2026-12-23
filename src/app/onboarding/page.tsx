import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ActionForm from "@/components/ActionForm";
import { cardClass, Loading, PageShell } from "@/components/ui";
import { getViewer } from "@/lib/auth";
import { createProfile } from "./actions";
import ProfileFields from "./ProfileFields";

export const metadata: Metadata = { title: "Set up your account" };

export default function OnboardingPage() {
  return (
    <PageShell>
      <div className={`${cardClass} mx-auto max-w-xl space-y-6`}>
        <h1 className="text-2xl font-bold tracking-tight">Set up your account</h1>
        <Suspense fallback={<Loading />}>
          <Onboarding />
        </Suspense>
      </div>
    </PageShell>
  );
}

async function Onboarding() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.role) redirect(`/${viewer.role}`);

  return (
    <ActionForm action={createProfile} submitLabel="Continue">
      <ProfileFields defaultName={viewer.name === "Account" ? "" : viewer.name} />
    </ActionForm>
  );
}
