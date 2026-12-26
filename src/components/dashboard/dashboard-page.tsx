"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CreateProjectDialog } from "@/components/dashboard/create-project-dialog";
import { TourGuide } from "@/components/tour/tour-guide";
import { Button } from "@/components/ui/button";
import { getPersistence } from "@/lib/persistence";
import { requestTour } from "@/lib/tour";
import { DASHBOARD_TOUR_STEPS } from "@/lib/tour-steps";
import type { Profile, Project } from "@/types/studio";

export function DashboardPage({ profile }: { profile: Profile }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [open, setOpen] = useState(false);
  const persistence = getPersistence();

  useEffect(() => {
    void persistence.listProjects().then(setProjects);
  }, [persistence]);

  return (
    <div className="min-h-dvh bg-[#f3ece2] text-[#1c1917]">
      <header className="border-b border-[#e0d4c6] px-5 py-5 md:px-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-heading text-3xl tracking-tight md:text-4xl">Threadform Studio</p>
            <p className="mt-1 max-w-xl text-sm text-[#6f675e]">
              A workspace for fashion illustration and collection development.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-[#6f675e]">{profile.displayName}</span>
            <Button variant="ghost" onClick={() => requestTour("dashboard")}>
              Take a tour
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                await persistence.signOut();
                window.location.reload();
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-8 md:px-10 md:py-12">
        <section className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-[11px] tracking-[0.22em] text-[#8a8178] uppercase">Welcome</p>
            <h1 className="mt-2 font-heading text-4xl leading-none md:text-6xl">Develop the next look.</h1>
            <p className="mt-4 max-w-lg text-[#5c564e]">
              Organize projects, sketch on a fashion canvas, keep croquis and references close, and return to saved work.
            </p>
          </div>
          <Button size="lg" className="w-full sm:w-fit" data-tour="dashboard-create" onClick={() => setOpen(true)}>
            Create new project
          </Button>
        </section>

        {persistence.mode === "local" ? (
          <p className="border border-[#e0d4c6] bg-[#faf6f0] px-4 py-3 text-sm text-[#5c564e]">
            Local studio mode is active. Projects are saved in this browser. Add Supabase keys to enable authenticated cloud persistence.
          </p>
        ) : null}

        <section data-tour="dashboard-projects">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-[11px] tracking-[0.2em] text-[#8a8178] uppercase">Recent projects</h2>
          </div>
          {projects.length === 0 ? (
            <div className="border border-dashed border-[#d4c7b8] bg-[#faf6f0] px-6 py-16 text-center md:px-8">
              <p className="font-heading text-3xl">No projects yet</p>
              <p className="mx-auto mt-3 max-w-md text-sm text-[#6f675e]">
                Start with a canvas size, then draw, place a croquis, and save your first fashion study.
              </p>
              <Button className="mt-6" data-tour="dashboard-create" onClick={() => setOpen(true)}>
                Create your first project
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {projects.map((project) => (
                <article key={project.id} className="overflow-hidden border border-[#e0d4c6] bg-[#faf6f0] transition-colors hover:border-[#cbbba9]">
                  <Link href={`/studio/${project.id}`} className="block">
                    <div className="aspect-[4/5] bg-[#e9e0d4]">
                      {project.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={project.thumbnail} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs tracking-[0.18em] text-[#8a8178] uppercase">
                          Empty canvas
                        </div>
                      )}
                    </div>
                    <div className="space-y-1 px-4 py-4">
                      <h3 className="font-heading text-2xl">{project.name}</h3>
                      <p className="text-xs tracking-[0.16em] text-[#8a8178] uppercase">{project.category}</p>
                      <p className="text-xs text-[#6f675e]">
                        Last edited {new Date(project.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  </Link>
                  <div className="flex items-center justify-between border-t border-[#e0d4c6] px-4 py-3">
                    <Link href={`/studio/${project.id}/moodboard`} className="text-xs tracking-[0.14em] uppercase">
                      Moodboard
                    </Link>
                    <Link href={`/studio/${project.id}`} className="text-xs tracking-[0.14em] uppercase">
                      Open editor
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
      <CreateProjectDialog open={open} onOpenChange={setOpen} />
      <TourGuide tourId="dashboard" steps={DASHBOARD_TOUR_STEPS} />
    </div>
  );
}
