import type { SupabaseClient } from "@supabase/supabase-js";
import { DB_TABLES } from "@/lib/constants/tables";
import type { Database } from "@/types/supabase";

type PredictionJobRow = Database["public"]["Tables"]["prediction_jobs"]["Row"];
type PredictionResultRow = Database["public"]["Tables"]["prediction_results"]["Row"];

// prediction_jobs tracks analysis lifecycle requests for a dataset.
// prediction_results stores model output summary and file references.

export async function listPredictionJobs(client: SupabaseClient<Database>): Promise<PredictionJobRow[]> {
  const result = await client
    .from(DB_TABLES.PREDICTION_JOBS)
    .select("*")
    .order("created_at", { ascending: false });
  const data = result.data as PredictionJobRow[] | null;
  const { error } = result;

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function listPredictionResults(client: SupabaseClient<Database>): Promise<PredictionResultRow[]> {
  const result = await client
    .from(DB_TABLES.PREDICTION_RESULTS)
    .select("*")
    .order("created_at", { ascending: false });
  const data = result.data as PredictionResultRow[] | null;
  const { error } = result;

  if (error) {
    throw error;
  }

  return data ?? [];
}

// Future integration:
// - Attach jobs to uploaded datasets
// - Map model output files from Storage to prediction_results.result_path
// - Add ownership and hospital scoping constraints in list queries
