import type { SupabaseClient } from "@supabase/supabase-js";
import { DB_TABLES } from "@/lib/constants/tables";
import type { Database } from "@/types/supabase";

type DatasetRow = Database["public"]["Tables"]["datasets"]["Row"];

// Datasets table stores upload metadata for CSV files.
// Storage object paths should map to this metadata via `storage_path`.

export async function listDatasets(client: SupabaseClient<Database>): Promise<DatasetRow[]> {
  const result = await client.from(DB_TABLES.DATASETS).select("*").order("created_at", { ascending: false });
  const data = result.data as DatasetRow[] | null;
  const { error } = result;

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function createDatasetMetadata(
  client: SupabaseClient<Database>,
  payload: Database["public"]["Tables"]["datasets"]["Insert"]
): Promise<DatasetRow> {
  const result = await client.from(DB_TABLES.DATASETS).insert(payload).select("*").single();
  const data = result.data as DatasetRow | null;
  const { error } = result;

  if (error) {
    throw error;
  }

  return data as DatasetRow;
}

// Future role-aware filter guidance:
// - Clinician: filter by owner_user_id = auth.uid()
// - Hospital admin: filter by hospital_id with expanded uploader visibility
// - Include joins to profiles/hospitals once role logic is enabled
