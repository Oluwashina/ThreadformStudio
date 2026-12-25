import { Suspense } from "react";
import { RequireProfile } from "@/components/auth/require-profile";
import { EditorShell } from "@/components/editor/editor-shell";

async function StudioProject({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  return (
    <RequireProfile>
      <EditorShell projectId={projectId} />
    </RequireProfile>
  );
}

export default function StudioProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f4efe6] text-sm tracking-[0.18em] uppercase">
          Opening studio
        </div>
      }
    >
      <StudioProject params={params} />
    </Suspense>
  );
}
