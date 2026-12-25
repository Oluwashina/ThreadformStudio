import { Suspense } from "react";
import { RequireProfile } from "@/components/auth/require-profile";
import { MoodboardEditor } from "@/components/moodboard/moodboard-editor";

async function MoodboardProject({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return (
    <RequireProfile>
      <MoodboardEditor projectId={projectId} />
    </RequireProfile>
  );
}

export default function MoodboardPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f4efe6] text-sm tracking-[0.18em] uppercase">
          Opening moodboard
        </div>
      }
    >
      <MoodboardProject params={params} />
    </Suspense>
  );
}
