"use client";

import { useEffect, useState } from "react";
import { StudioGate } from "@/components/auth/studio-gate";
import { getPersistence } from "@/lib/persistence";

export function RequireProfile({ children }: { children: React.ReactNode }) {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    void getPersistence()
      .getProfile()
      .then((profile) => setAllowed(Boolean(profile)));
  }, []);

  if (allowed === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4efe6] text-sm tracking-[0.18em] uppercase">
        Opening studio
      </div>
    );
  }

  if (!allowed) {
    return <StudioGate />;
  }

  return children;
}
