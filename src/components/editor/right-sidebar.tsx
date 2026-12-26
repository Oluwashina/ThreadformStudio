"use client";

import { BrushLibrary } from "@/components/editor/brush-library";
import { CroquisPanel } from "@/components/editor/croquis-panel";
import { LayerPanel } from "@/components/editor/layer-panel";
import { PalettePanel } from "@/components/editor/palette-panel";
import { PropertiesPanel } from "@/components/editor/properties-panel";
import { ReferencePanel } from "@/components/editor/reference-panel";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { subscribeStudioTab } from "@/lib/tour";
import { useEditorStore } from "@/stores/editor-store";
import { useEffect, useState } from "react";

function SidebarPanels() {
  const [tab, setTab] = useState("layers");

  useEffect(() => subscribeStudioTab(setTab), []);

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => {
        if (typeof value === "string") {
          setTab(value);
        }
      }}
      className="flex h-full flex-col gap-0"
    >
      <TabsList data-tour="studio-tabs" className="mx-3 mt-3 grid w-auto grid-cols-5">
        <TabsTrigger value="layers">Layers</TabsTrigger>
        <TabsTrigger value="brushes">Brush</TabsTrigger>
        <TabsTrigger value="color">Color</TabsTrigger>
        <TabsTrigger value="refs">Refs</TabsTrigger>
        <TabsTrigger value="figure">Figure</TabsTrigger>
      </TabsList>
      <ScrollArea className="min-h-0 flex-1 px-3 py-4">
        <TabsContent value="layers" className="space-y-6">
          <LayerPanel />
          <PropertiesPanel />
        </TabsContent>
        <TabsContent value="brushes">
          <BrushLibrary />
        </TabsContent>
        <TabsContent value="color">
          <PalettePanel />
        </TabsContent>
        <TabsContent value="refs">
          <ReferencePanel />
        </TabsContent>
        <TabsContent value="figure">
          <CroquisPanel />
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

export function RightSidebar({ mobile = false }: { mobile?: boolean }) {
  const rightOpen = useEditorStore((state) => state.rightOpen);
  const setRightOpen = useEditorStore((state) => state.setRightOpen);

  if (mobile) {
    return (
      <Sheet open={rightOpen} onOpenChange={setRightOpen}>
        <SheetContent side="right" data-tour="studio-panels" className="w-[min(100vw,340px)] bg-[#f6f0e7] p-0">
          <SheetHeader className="border-b border-[#e0d4c6] px-4 py-3">
            <SheetTitle className="font-heading text-2xl">Studio panels</SheetTitle>
          </SheetHeader>
          <div className="h-[calc(100%-57px)]">
            <SidebarPanels />
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  if (!rightOpen) {
    return null;
  }

  return (
    <aside data-tour="studio-panels" className="flex w-[312px] shrink-0 flex-col border-l border-[#e0d4c6] bg-[#f6f0e7]">
      <SidebarPanels />
    </aside>
  );
}
