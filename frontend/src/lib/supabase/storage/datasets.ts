import type { SupabaseClient } from "@supabase/supabase-js";
import { STORAGE_BUCKETS } from "@/lib/constants/buckets";
import type { Database } from "@/types/supabase";

// Storage preparation notes:
// - ASSAY_UPLOADS: raw CSV uploads from clinicians
// - PREDICTION_OUTPUTS: generated prediction outputs for retrieve/download flows
// - AVATARS: future account profile images

export async function uploadDatasetCsv(
  client: SupabaseClient<Database>,
  filePath: string,
  file: File
) {
  const { data, error } = await client.storage.from(STORAGE_BUCKETS.ASSAY_UPLOADS).upload(filePath, file, {
    upsert: false,
    contentType: "text/csv"
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function createPredictionDownloadUrl(
  client: SupabaseClient<Database>,
  storagePath: string,
  expiresInSeconds = 60
) {
  const { data, error } = await client.storage
    .from(STORAGE_BUCKETS.PREDICTION_OUTPUTS)
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error) {
    throw error;
  }

  return data;
}

export async function createAvatarUploadUrl(
  client: SupabaseClient<Database>,
  filePath: string
) {
  const { data, error } = await client.storage
    .from(STORAGE_BUCKETS.AVATARS)
    .createSignedUploadUrl(filePath, { upsert: true });

  if (error) {
    throw error;
  }

  return data;
}

// Future helper ideas:
// - enforce hospital/user folder strategy in storage paths
// - unify upload naming conventions for dataset and prediction outputs
