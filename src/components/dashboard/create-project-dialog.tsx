"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getPersistence } from "@/lib/persistence";
import { CANVAS_PRESETS, PROJECT_CATEGORIES } from "@/types/studio";

const schema = z.object({
  name: z.string().min(2, "Give the project a name."),
  description: z.string().max(280),
  category: z.enum(PROJECT_CATEGORIES),
  canvasWidth: z.number().min(400).max(4000),
  canvasHeight: z.number().min(400).max(4000),
});

type FormValues = z.infer<typeof schema>;

export function CreateProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      description: "",
      category: "illustration",
      canvasWidth: 1200,
      canvasHeight: 1600,
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const project = await getPersistence().createProject({
        ...values,
        coverFile,
      });
      onOpenChange(false);
      form.reset();
      setCoverFile(null);
      router.push(`/studio/${project.id}`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create project.");
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto rounded-none bg-[#fbf7f1] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">New project</DialogTitle>
          <DialogDescription>
            Set the canvas and collection details before you start drawing.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <Label htmlFor="name">Project name</Label>
            <Input id="name" {...form.register("name")} />
            {form.formState.errors.name ? (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" {...form.register("description")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <select
              id="category"
              className="h-8 w-full border border-[#e4d9cc] bg-transparent px-2 text-sm"
              {...form.register("category")}
            >
              {PROJECT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label>Canvas</Label>
            <div className="grid grid-cols-2 gap-2">
              {CANVAS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="border border-[#e4d9cc] px-3 py-2 text-left text-xs"
                  onClick={() => {
                    form.setValue("canvasWidth", preset.width);
                    form.setValue("canvasHeight", preset.height);
                  }}
                >
                  <span className="block text-[#1c1917]">{preset.label}</span>
                  <span className="text-[#8a8178]">
                    {preset.width} × {preset.height}
                  </span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                {...form.register("canvasWidth", { valueAsNumber: true })}
              />
              <Input
                type="number"
                {...form.register("canvasHeight", { valueAsNumber: true })}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cover">Cover image</Label>
            <Input
              id="cover"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)}
            />
          </div>
          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button type="submit">Create project</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
