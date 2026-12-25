import { createEmptyDocument } from "@/lib/canvas/defaults";
import { createId, nowIso } from "@/lib/ids";
import {
  idbDelete,
  idbGet,
  idbGetAll,
  idbGetAllByIndex,
  idbSet,
  STORES,
} from "@/lib/persistence/idb";
import type { PersistenceAdapter } from "@/lib/persistence/types";
import type {
  AssetRecord,
  CanvasDocument,
  CreateProjectInput,
  DesignVariation,
  Moodboard,
  Palette,
  Profile,
  Project,
} from "@/types/studio";

const PROFILE_KEY = "profile";

async function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}

async function readImageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => reject(new Error("Unable to read image dimensions."));
    image.src = src;
  });
}

export const localAdapter: PersistenceAdapter = {
  mode: "local",

  async getProfile() {
    return (await idbGet<Profile>(STORES.meta, PROFILE_KEY)) ?? null;
  },

  async signInLocal(displayName: string) {
    const profile: Profile = {
      id: "local-artist",
      displayName: displayName.trim() || "Studio artist",
    };
    await idbSet(STORES.meta, profile, PROFILE_KEY);
    return profile;
  },

  async signOut() {
    await idbDelete(STORES.meta, PROFILE_KEY);
  },

  async listProjects() {
    const projects = await idbGetAll<Project>(STORES.projects);
    return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async createProject(input: CreateProjectInput) {
    const timestamp = nowIso();
    const projectId = createId();
    const variationId = createId();
    let coverAssetId: string | null = null;

    if (input.coverFile) {
      const src = await fileToDataUrl(input.coverFile);
      const size = await readImageSize(src);
      const asset: AssetRecord = {
        id: createId(),
        projectId,
        name: input.coverFile.name,
        mimeType: input.coverFile.type,
        width: size.width,
        height: size.height,
        src,
        createdAt: timestamp,
      };
      await idbSet(STORES.assets, asset);
      coverAssetId = asset.id;
    }

    const project: Project = {
      id: projectId,
      name: input.name,
      description: input.description,
      category: input.category,
      canvasWidth: input.canvasWidth,
      canvasHeight: input.canvasHeight,
      coverAssetId,
      thumbnail: null,
      activeVariationId: variationId,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const variation: DesignVariation = {
      id: variationId,
      projectId,
      name: "Original",
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const document = createEmptyDocument(variationId, input.canvasWidth, input.canvasHeight);
    const moodboard: Moodboard = {
      id: createId(),
      projectId,
      name: `${input.name} moodboard`,
      background: "#f4efe6",
      elements: [],
      updatedAt: timestamp,
    };

    await idbSet(STORES.projects, project);
    await idbSet(STORES.variations, variation);
    await idbSet(STORES.documents, document);
    await idbSet(STORES.moodboards, moodboard);
    return project;
  },

  async getProject(projectId: string) {
    return (await idbGet<Project>(STORES.projects, projectId)) ?? null;
  },

  async updateProject(project: Project) {
    await idbSet(STORES.projects, { ...project, updatedAt: nowIso() });
  },

  async deleteProject(projectId: string) {
    const variations = await idbGetAllByIndex<DesignVariation>(STORES.variations, "projectId", projectId);
    const assets = await idbGetAllByIndex<AssetRecord>(STORES.assets, "projectId", projectId);
    await idbDelete(STORES.projects, projectId);
    await idbDelete(STORES.moodboards, projectId);
    for (const variation of variations) {
      await idbDelete(STORES.variations, variation.id);
      await idbDelete(STORES.documents, variation.id);
    }
    for (const asset of assets) {
      await idbDelete(STORES.assets, asset.id);
    }
  },

  async listVariations(projectId: string) {
    const variations = await idbGetAllByIndex<DesignVariation>(STORES.variations, "projectId", projectId);
    return variations.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  async createVariation(projectId: string, name: string, sourceVariationId: string) {
    const source = await idbGet<CanvasDocument>(STORES.documents, sourceVariationId);
    if (!source) {
      throw new Error("Source variation could not be found.");
    }

    const timestamp = nowIso();
    const variation: DesignVariation = {
      id: createId(),
      projectId,
      name,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const document: CanvasDocument = {
      ...structuredClone(source),
      id: createId(),
      variationId: variation.id,
    };

    await idbSet(STORES.variations, variation);
    await idbSet(STORES.documents, document);
    return variation;
  },

  async renameVariation(variationId: string, name: string) {
    const variation = await idbGet<DesignVariation>(STORES.variations, variationId);
    if (!variation) {
      return;
    }
    await idbSet(STORES.variations, { ...variation, name, updatedAt: nowIso() });
  },

  async loadDocument(variationId: string) {
    return (await idbGet<CanvasDocument>(STORES.documents, variationId)) ?? null;
  },

  async saveDocument(document: CanvasDocument) {
    await idbSet(STORES.documents, document);
  },

  async listAssets(projectId: string) {
    return idbGetAllByIndex<AssetRecord>(STORES.assets, "projectId", projectId);
  },

  async saveAsset(asset: AssetRecord, file?: Blob) {
    const src = file ? await fileToDataUrl(file) : asset.src;
    const stored = { ...asset, src };
    await idbSet(STORES.assets, stored);
    return stored;
  },

  async listPalettes(projectId?: string) {
    const palettes = await idbGetAll<Palette>(STORES.palettes);
    if (!projectId) {
      return palettes;
    }
    return palettes.filter((palette) => palette.projectId === projectId || palette.projectId === null);
  },

  async savePalette(palette: Palette) {
    await idbSet(STORES.palettes, palette);
  },

  async deletePalette(paletteId: string) {
    await idbDelete(STORES.palettes, paletteId);
  },

  async loadMoodboard(projectId: string) {
    const existing = await idbGet<Moodboard>(STORES.moodboards, projectId);
    if (existing) {
      return existing;
    }

    const moodboard: Moodboard = {
      id: createId(),
      projectId,
      name: "Moodboard",
      background: "#f4efe6",
      elements: [],
      updatedAt: nowIso(),
    };
    await idbSet(STORES.moodboards, moodboard);
    return moodboard;
  },

  async saveMoodboard(moodboard: Moodboard) {
    await idbSet(STORES.moodboards, { ...moodboard, updatedAt: nowIso() });
  },

  async loadStudio(projectId: string, variationId?: string) {
    const project = await this.getProject(projectId);
    if (!project) {
      return null;
    }

    const variations = await this.listVariations(projectId);
    const activeVariationId = variationId ?? project.activeVariationId;
    const document = await this.loadDocument(activeVariationId);
    if (!document) {
      return null;
    }

    return {
      project,
      variations,
      document,
      assets: await this.listAssets(projectId),
      palettes: await this.listPalettes(projectId),
      moodboard: await this.loadMoodboard(projectId),
    };
  },
};
