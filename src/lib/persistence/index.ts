import { isSupabaseConfigured } from "@/lib/supabase/config";
import { localAdapter } from "@/lib/persistence/local-adapter";
import { supabaseAdapter } from "@/lib/persistence/supabase-adapter";
import type { PersistenceAdapter } from "@/lib/persistence/types";

export function getPersistence(): PersistenceAdapter {
  return isSupabaseConfigured() ? supabaseAdapter : localAdapter;
}

export type { PersistenceAdapter };
