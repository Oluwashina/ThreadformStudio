"use client";

import { useEffect, useState } from "react";
import { DashboardPage } from "@/components/dashboard/dashboard-page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPersistence } from "@/lib/persistence";
import type { Profile } from "@/types/studio";

export function StudioGate() {
  const persistence = getPersistence();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState("Studio artist");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void persistence
      .getProfile()
      .then(setProfile)
      .finally(() => setLoading(false));
  }, [persistence]);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f3ece2] text-sm tracking-[0.18em] text-[#6f675e] uppercase">
        Opening studio
      </div>
    );
  }

  if (profile) {
    return <DashboardPage profile={profile} />;
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f3ece2] px-5">
      <div className="w-full max-w-md border border-[#e0d4c6] bg-[#faf6f0] p-6 sm:p-8">
        <p className="font-heading text-4xl">Threadform Studio</p>
        <p className="mt-2 text-sm text-[#6f675e]">
          {persistence.mode === "local"
            ? "Enter a studio name to keep projects in this browser."
            : "Sign in to open your private fashion workspace."}
        </p>
        <form
          className="mt-6 space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            setError(null);
            try {
              if (persistence.mode === "local") {
                setProfile(await persistence.signInLocal(displayName));
                return;
              }
              if (mode === "signup") {
                setProfile(await persistence.signUpWithPassword?.(email, password, displayName) ?? null);
              } else {
                setProfile(await persistence.signInWithPassword?.(email, password) ?? null);
              }
            } catch (authError) {
              setError(authError instanceof Error ? authError.message : "Unable to enter the studio.");
            }
          }}
        >
          {persistence.mode === "supabase" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            </>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="displayName">Studio name</Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
            />
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <Button type="submit" className="w-full">
            {persistence.mode === "local" ? "Enter studio" : mode === "signup" ? "Create account" : "Sign in"}
          </Button>
        </form>
        {persistence.mode === "supabase" ? (
          <button
            type="button"
            className="mt-4 text-xs tracking-[0.14em] uppercase"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          >
            {mode === "signin" ? "Need an account?" : "Already have an account?"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
