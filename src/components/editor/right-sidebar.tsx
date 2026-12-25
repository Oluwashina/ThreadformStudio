"use client";

import { CroquisPanel } from "@/components/editor/croquis-panel";
import { LayerPanel } from "@/components/editor/layer-panel";
import { PalettePanel } from "@/components/editor/palette-panel";
import { PropertiesPanel } from "@/components/editor/properties-panel";
import { ReferencePanel } from "@/components/editor/reference-panel";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEditorStore } from "@/stores/editor-store";

export function RightSidebar() {
  const rightOpen = useEditorStore((state) => state.rightOpen);

  if (!rightOpen) {
    return null;
  }

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-l border-[#e4d9cc] bg-[#f7f1e8]">
      <Tabs defaultValue="layers" className="flex h-full flex-col gap-0">
        <TabsList className="mx-3 mt-3 grid w-auto grid-cols-4">
          <TabsTrigger value="layers">Layers</TabsTrigger>
          <TabsTrigger value="color">Color</TabsTrigger>
          <TabsTrigger value="refs">Refs</TabsTrigger>
          <TabsTrigger value="figure">Figure</TabsTrigger>
        </TabsList>
        <ScrollArea className="flex-1 px-3 py-4">
          <TabsContent value="layers" className="space-y-6">
            <LayerPanel />
            <PropertiesPanel />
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
    </aside>
  );
}
