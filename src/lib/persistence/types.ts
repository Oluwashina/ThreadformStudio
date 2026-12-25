import type {
  AssetRecord,
  CanvasDocument,
  CreateProjectInput,
  DesignVariation,
  Moodboard,
  Palette,
  Profile,
  Project,
  StudioSnapshot,
} from "@/types/studio";

export interface PersistenceAdapter {
  mode: "local" | "supabase";
  getProfile(): Promise<Profile | null>;
  signInLocal(displayName: string): Promise<Profile>;
  signInWithPassword?(email: string, password: string): Promise<Profile>;
  signUpWithPassword?(email: string, password: string, displayName: string): Promise<Profile>;
  signOut(): Promise<void>;
  listProjects(): Promise<Project[]>;
  createProject(input: CreateProjectInput): Promise<Project>;
  getProject(projectId: string): Promise<Project | null>;
  updateProject(project: Project): Promise<void>;
  deleteProject(projectId: string): Promise<void>;
  listVariations(projectId: string): Promise<DesignVariation[]>;
  createVariation(projectId: string, name: string, sourceVariationId: string): Promise<DesignVariation>;
  renameVariation(variationId: string, name: string): Promise<void>;
  loadDocument(variationId: string): Promise<CanvasDocument | null>;
  saveDocument(document: CanvasDocument): Promise<void>;
  listAssets(projectId: string): Promise<AssetRecord[]>;
  saveAsset(asset: AssetRecord, file?: Blob): Promise<AssetRecord>;
  listPalettes(projectId?: string): Promise<Palette[]>;
  savePalette(palette: Palette): Promise<void>;
  deletePalette(paletteId: string): Promise<void>;
  loadMoodboard(projectId: string): Promise<Moodboard>;
  saveMoodboard(moodboard: Moodboard): Promise<void>;
  loadStudio(projectId: string, variationId?: string): Promise<StudioSnapshot | null>;
}
