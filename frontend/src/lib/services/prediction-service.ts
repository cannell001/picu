import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

export type InferenceResult = {
  status: "success" | "partial";
  message: string;
  upload_id: string | null;
  supported_assays: string[];
  unsupported_assays: string[];
  predictions: Array<{
    result_path: string;
    prediction: {
      assay: string | null;
      model_used: string | null;
      cmv: {
        pred_label: string | null;
        prob_R: number | null;
      };
      ebv: {
        pred_label: string | null;
        prob_R: number | null;
      };
      joint: {
        pred_label: string | null;
        probs: Record<string, number>;
      };
    };
  }>;
};

export async function runPredictionForFile(file: File): Promise<InferenceResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/api/predict", {
    method: "POST",
    body: formData
  });

  const payload = (await response.json()) as Partial<InferenceResult> & {
    error?: string;
    details?: { message?: string };
  };

  if (!response.ok) {
    const apiError = payload.error?.trim();
    const detailMessage = payload.details?.message?.trim();
    throw new Error(apiError || detailMessage || "Prediction request failed.");
  }

  if ((payload.status !== "success" && payload.status !== "partial") || !Array.isArray(payload.predictions)) {
    throw new Error("Server returned an invalid prediction response.");
  }

  return {
    status: payload.status,
    message: typeof payload.message === "string" ? payload.message : "Prediction completed.",
    upload_id: typeof payload.upload_id === "string" ? payload.upload_id : null,
    supported_assays: Array.isArray(payload.supported_assays)
      ? payload.supported_assays.filter((item): item is string => typeof item === "string")
      : [],
    unsupported_assays: Array.isArray(payload.unsupported_assays)
      ? payload.unsupported_assays.filter((item): item is string => typeof item === "string")
      : [],
    predictions: payload.predictions
  };
}

export type StartPredictionJobInput = {
  datasetId: string;
  requestedByUserId: string;
  hospitalId?: string | null;
};

export type PredictionJobStatus = "queued" | "running" | "completed" | "failed" | "partial";

export type PredictionJobSummary = {
  jobId: string;
  datasetId: string;
  status: PredictionJobStatus;
  createdAt?: string;
};

export type PredictionResultSummary = {
  jobId: string;
  resultPath: string | null;
  summary: Database["public"]["Tables"]["prediction_results"]["Row"]["summary"];
};

// Service placeholder for future orchestration between DB metadata and model execution endpoints.
// Keep page components thin by calling this service layer for prediction workflows.
export async function startPredictionJob(
  client: SupabaseClient<Database>,
  input: StartPredictionJobInput
): Promise<PredictionJobSummary> {
  void client;
  void input;
  throw new Error("startPredictionJob is not implemented yet.");
}

export async function getPredictionStatus(
  client: SupabaseClient<Database>,
  jobId: string
): Promise<PredictionJobSummary | null> {
  void client;
  void jobId;
  throw new Error("getPredictionStatus is not implemented yet.");
}

export async function getPredictionResults(
  client: SupabaseClient<Database>,
  jobId: string
): Promise<PredictionResultSummary | null> {
  void client;
  void jobId;
  throw new Error("getPredictionResults is not implemented yet.");
}
