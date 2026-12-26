import { createEmptyDocument } from "@/lib/canvas/defaults";
import { createId, nowIso } from "@/lib/ids";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PersistenceAdapter } from "@/lib/persistence/types";
import type {
  AssetRecord,
  CanvasDocument,
  CreateProjectInput,
  DesignVariation,
  Layer,
  Moodboard,
  MoodboardElement,
  Palette,
  Project,
  ProjectCategory,
} from "@/types/studio";

type ProjectRow = {
  id: string;
  name: string;
  description: string;
  category: ProjectCategory;
  canvas_width: number;
  canvas_height: number;
  cover_asset_id: string | null;
  thumbnail: string | null;
  active_variation_id: string;
  created_at: string;
  updated_at: string;
};

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    canvasWidth: row.canvas_width,
    canvasHeight: row.canvas_height,
    coverAssetId: row.cover_asset_id,
    thumbnail: row.thumbnail,
    activeVariationId: row.active_variation_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function requireUserId(): Promise<string> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("You need to sign in to access the studio.");
  }
  return data.user.id;
}

async function signedAssetUrl(path: string): Promise<string> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.storage.from("studio-assets").createSignedUrl(path, 60 * 60);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? "Unable to load asset.");
  }
  return data.signedUrl;
}

async function persistLayers(documentId: string, layers: Layer[]): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  await supabase.from("layers").delete().eq("document_id", documentId);
  if (layers.length === 0) {
    return;
  }

  const { error } = await supabase.from("layers").insert(
    layers.map((layer, index) => ({
      id: layer.id,
      document_id: documentId,
      name: layer.name,
      kind: layer.kind,
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      sort_order: index,
      objects: layer.objects,
    })),
  );

  if (error) {
    throw new Error(error.message);
  }
}

export const supabaseAdapter: PersistenceAdapter = {
  mode: "supabase",

  async getProfile() {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      return null;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, display_name")
      .eq("id", data.user.id)
      .maybeSingle();

    return {
      id: data.user.id,
      displayName: profile?.display_name ?? data.user.email ?? "Studio artist",
      email: data.user.email ?? undefined,
    };
  },

  async signInLocal() {
    throw new Error("Local studio sign-in is unavailable when Supabase is configured.");
  },

  async signInWithPassword(email: string, password: string) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      throw new Error(error.message);
    }
    const profile = await this.getProfile();
    if (!profile) {
      throw new Error("Unable to load profile.");
    }
    return profile;
  },

  async signUpWithPassword(email: string, password: string, displayName: string) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) {
      throw new Error(error.message);
    }
    const profile = await this.getProfile();
    if (!profile) {
      throw new Error("Check your email to confirm the account, then sign in.");
    }
    return profile;
  },

  async signOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
  },

  async listProjects() {
    const supabase = createSupabaseBrowserClient();
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("projects")
      .select("*")
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }
    return (data as ProjectRow[]).map(mapProject);
  },

  async createProject(input: CreateProjectInput) {
    const supabase = createSupabaseBrowserClient();
    const userId = await requireUserId();
    const timestamp = nowIso();
    const variationId = createId();
    const document = createEmptyDocument(variationId, input.canvasWidth, input.canvasHeight);

    const { data: projectRow, error: projectError } = await supabase
      .from("projects")
      .insert({
        owner_id: userId,
        name: input.name,
        description: input.description,
        category: input.category,
        canvas_width: input.canvasWidth,
        canvas_height: input.canvasHeight,
        active_variation_id: variationId,
        created_at: timestamp,
        updated_at: timestamp,
      })
      .select("*")
      .single();

    if (projectError || !projectRow) {
      throw new Error(projectError?.message ?? "Unable to create project.");
    }

    const project = mapProject(projectRow as ProjectRow);

    const { error: variationError } = await supabase.from("design_variations").insert({
      id: variationId,
      project_id: project.id,
      name: "Original",
    });
    if (variationError) {
      throw new Error(variationError.message);
    }

    const { data: documentRow, error: documentError } = await supabase
      .from("canvas_documents")
      .insert({
        id: document.id,
        variation_id: variationId,
        width: document.width,
        height: document.height,
        background: document.background,
        document,
      })
      .select("id")
      .single();
    if (documentError || !documentRow) {
      throw new Error(documentError?.message ?? "Unable to create canvas document.");
    }

    await persistLayers(documentRow.id, document.layers);

    await supabase.from("moodboards").insert({
      project_id: project.id,
      name: `${input.name} moodboard`,
    });

    if (input.coverFile) {
      const asset = await this.saveAsset(
        {
          id: createId(),
          projectId: project.id,
          name: input.coverFile.name,
          mimeType: input.coverFile.type,
          width: 0,
          height: 0,
          src: "",
          createdAt: timestamp,
        },
        input.coverFile,
      );
      await this.updateProject({ ...project, coverAssetId: asset.id });
      project.coverAssetId = asset.id;
    }

    return project;
  },

  async getProject(projectId: string) {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase.from("projects").select("*").eq("id", projectId).maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    return data ? mapProject(data as ProjectRow) : null;
  },

  async updateProject(project: Project) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("projects")
      .update({
        name: project.name,
        description: project.description,
        category: project.category,
        canvas_width: project.canvasWidth,
        canvas_height: project.canvasHeight,
        cover_asset_id: project.coverAssetId,
        thumbnail: project.thumbnail,
        active_variation_id: project.activeVariationId,
        updated_at: nowIso(),
      })
      .eq("id", project.id);
    if (error) {
      throw new Error(error.message);
    }
  },

  async deleteProject(projectId: string) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.from("projects").delete().eq("id", projectId);
    if (error) {
      throw new Error(error.message);
    }
  },

  async listVariations(projectId: string) {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("design_variations")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at");
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map((row) => ({
      id: row.id,
      projectId: row.project_id,
      name: row.name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) satisfies DesignVariation[];
  },

  async createVariation(projectId: string, name: string, sourceVariationId: string) {
    const source = await this.loadDocument(sourceVariationId);
    if (!source) {
      throw new Error("Source variation could not be found.");
    }

    const supabase = createSupabaseBrowserClient();
    const variationId = createId();
    const { data, error } = await supabase
      .from("design_variations")
      .insert({ id: variationId, project_id: projectId, name })
      .select("*")
      .single();
    if (error || !data) {
      throw new Error(error?.message ?? "Unable to create variation.");
    }

    const document: CanvasDocument = {
      ...structuredClone(source),
      id: createId(),
      variationId,
    };
    await this.saveDocument(document);

    return {
      id: data.id,
      projectId: data.project_id,
      name: data.name,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  },

  async renameVariation(variationId: string, name: string) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("design_variations")
      .update({ name, updated_at: nowIso() })
      .eq("id", variationId);
    if (error) {
      throw new Error(error.message);
    }
  },

  async loadDocument(variationId: string) {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("canvas_documents")
      .select("*")
      .eq("variation_id", variationId)
      .maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    if (!data) {
      return null;
    }

    const stored = data.document as CanvasDocument;
    const { data: layerRows } = await supabase
      .from("layers")
      .select("*")
      .eq("document_id", data.id)
      .order("sort_order");

    const storedLayers = new Map(stored.layers.map((layer) => [layer.id, layer]));
    const layers: Layer[] =
      layerRows && layerRows.length > 0
        ? layerRows.map((row) => ({
            id: row.id,
            name: row.name,
            kind: row.kind,
            visible: row.visible,
            locked: row.locked,
            clipped: Boolean(row.clipped ?? storedLayers.get(row.id)?.clipped),
            alphaLocked: Boolean(storedLayers.get(row.id)?.alphaLocked),
            blendMode: storedLayers.get(row.id)?.blendMode ?? "normal",
            opacity: Number(row.opacity),
            objects: row.objects,
            groupId: storedLayers.get(row.id)?.groupId ?? null,
            adjustments: storedLayers.get(row.id)?.adjustments,
            maskAssetId: storedLayers.get(row.id)?.maskAssetId ?? null,
            maskEnabled: Boolean(storedLayers.get(row.id)?.maskEnabled),
          }))
        : stored.layers.map((layer) => ({
            ...layer,
            clipped: Boolean(layer.clipped),
            alphaLocked: Boolean(layer.alphaLocked),
            blendMode: layer.blendMode ?? "normal",
          }));

    return {
      id: data.id,
      variationId,
      width: data.width,
      height: data.height,
      background: data.background,
      layers,
      perspective: stored.perspective,
      dpi: stored.dpi ?? 72,
      groups: stored.groups ?? [],
      guides: stored.guides,
      measurements: stored.measurements,
      lookNotes: stored.lookNotes ?? "",
      symmetry: stored.symmetry,
    };
  },

  async saveDocument(document: CanvasDocument) {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("canvas_documents")
      .upsert(
        {
          id: document.id,
          variation_id: document.variationId,
          width: document.width,
          height: document.height,
          background: document.background,
          document,
          updated_at: nowIso(),
        },
        { onConflict: "variation_id" },
      )
      .select("id")
      .single();
    if (error || !data) {
      throw new Error(error?.message ?? "Unable to save canvas.");
    }
    await persistLayers(data.id, document.layers);
  },

  async listAssets(projectId: string) {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("reference_assets")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }

    const assets: AssetRecord[] = [];
    for (const row of data ?? []) {
      assets.push({
        id: row.id,
        projectId: row.project_id,
        name: row.name,
        mimeType: row.mime_type,
        width: row.width,
        height: row.height,
        src: await signedAssetUrl(row.storage_path),
        storagePath: row.storage_path,
        createdAt: row.created_at,
      });
    }
    return assets;
  },

  async saveAsset(asset: AssetRecord, file?: Blob) {
    const supabase = createSupabaseBrowserClient();
    const userId = await requireUserId();
    const blob = file ?? (asset.src ? await fetch(asset.src).then((response) => response.blob()) : null);
    if (!blob) {
      throw new Error("Asset file is missing.");
    }
    const extension = asset.mimeType.split("/")[1] ?? "png";
    const storagePath = `${userId}/${asset.projectId}/${asset.id}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("studio-assets")
      .upload(storagePath, blob, { upsert: true, contentType: asset.mimeType });
    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { error } = await supabase.from("reference_assets").upsert({
      id: asset.id,
      owner_id: userId,
      project_id: asset.projectId,
      name: asset.name,
      mime_type: asset.mimeType,
      width: asset.width,
      height: asset.height,
      storage_path: storagePath,
    });
    if (error) {
      throw new Error(error.message);
    }

    return {
      ...asset,
      src: await signedAssetUrl(storagePath),
      storagePath,
    };
  },

  async listPalettes(projectId?: string) {
    const supabase = createSupabaseBrowserClient();
    const userId = await requireUserId();
    let query = supabase.from("palettes").select("*").eq("owner_id", userId);
    if (projectId) {
      query = query.or(`project_id.eq.${projectId},project_id.is.null`);
    }
    const { data, error } = await query.order("updated_at", { ascending: false });
    if (error) {
      throw new Error(error.message);
    }
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      colors: row.colors ?? [],
      projectId: row.project_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })) satisfies Palette[];
  },

  async savePalette(palette: Palette) {
    const supabase = createSupabaseBrowserClient();
    const userId = await requireUserId();
    const { error } = await supabase.from("palettes").upsert({
      id: palette.id,
      owner_id: userId,
      project_id: palette.projectId,
      name: palette.name,
      colors: palette.colors,
      updated_at: nowIso(),
    });
    if (error) {
      throw new Error(error.message);
    }
  },

  async deletePalette(paletteId: string) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.from("palettes").delete().eq("id", paletteId);
    if (error) {
      throw new Error(error.message);
    }
  },

  async loadMoodboard(projectId: string) {
    const supabase = createSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("moodboards")
      .select("*")
      .eq("project_id", projectId)
      .maybeSingle();
    if (error) {
      throw new Error(error.message);
    }

    let board = data;
    if (!board) {
      const inserted = await supabase
        .from("moodboards")
        .insert({ project_id: projectId, name: "Moodboard" })
        .select("*")
        .single();
      if (inserted.error || !inserted.data) {
        throw new Error(inserted.error?.message ?? "Unable to create moodboard.");
      }
      board = inserted.data;
    }

    const { data: elements, error: elementError } = await supabase
      .from("moodboard_elements")
      .select("*")
      .eq("moodboard_id", board.id)
      .order("z_index");
    if (elementError) {
      throw new Error(elementError.message);
    }

    return {
      id: board.id,
      projectId,
      name: board.name,
      background: board.background,
      updatedAt: board.updated_at,
      elements: (elements ?? []).map(
        (row): MoodboardElement => ({
          id: row.id,
          type: row.type,
          x: Number(row.x),
          y: Number(row.y),
          width: Number(row.width),
          height: Number(row.height),
          rotation: Number(row.rotation),
          zIndex: row.z_index,
          text: row.text ?? undefined,
          color: row.color ?? undefined,
          assetId: row.asset_id ?? undefined,
          material: row.material ?? undefined,
        }),
      ),
    } satisfies Moodboard;
  },

  async saveMoodboard(moodboard: Moodboard) {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase
      .from("moodboards")
      .update({
        name: moodboard.name,
        background: moodboard.background,
        updated_at: nowIso(),
      })
      .eq("id", moodboard.id);
    if (error) {
      throw new Error(error.message);
    }

    await supabase.from("moodboard_elements").delete().eq("moodboard_id", moodboard.id);
    if (moodboard.elements.length === 0) {
      return;
    }

    const { error: elementError } = await supabase.from("moodboard_elements").insert(
      moodboard.elements.map((element) => ({
        id: element.id,
        moodboard_id: moodboard.id,
        type: element.type,
        x: element.x,
        y: element.y,
        width: element.width,
        height: element.height,
        rotation: element.rotation,
        z_index: element.zIndex,
        text: element.text ?? null,
        color: element.color ?? null,
        asset_id: element.assetId ?? null,
        material: element.material ?? null,
      })),
    );
    if (elementError) {
      throw new Error(elementError.message);
    }
  },

  async loadStudio(projectId: string, variationId?: string) {
    const project = await this.getProject(projectId);
    if (!project) {
      return null;
    }
    const variations = await this.listVariations(projectId);
    const document = await this.loadDocument(variationId ?? project.activeVariationId);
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
