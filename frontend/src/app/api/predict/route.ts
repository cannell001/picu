import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { spawn } from "child_process";
import { NextResponse } from "next/server";
import { APPROVAL_STATUS } from "@/lib/constants/approval-status";
import { DB_TABLES } from "@/lib/constants/tables";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Json, ProfileRow } from "@/types/supabase";

export const runtime = "nodejs";

type InferencePrediction = {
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
};

type InferenceResponse = {
  status: "success" | "partial" | "failed";
  message: string;
  upload_id: string | null;
  supported_assays: string[];
  unsupported_assays: string[];
  predictions: InferencePrediction[];
};

type ProfileGateRecord = Pick<ProfileRow, "approval_status" | "hospital_id">;

const parsedMaxUploadBytes = Number(process.env.ML_UPLOAD_MAX_BYTES);
const MAX_UPLOAD_SIZE_BYTES = Number.isFinite(parsedMaxUploadBytes) && parsedMaxUploadBytes > 0
  ? parsedMaxUploadBytes
  : 10 * 1024 * 1024;

function normalizeStatus(rawStatus: string | null | undefined): string {
  const status = rawStatus?.toLowerCase().trim();

  if (status === APPROVAL_STATUS.APPROVED) {
    return APPROVAL_STATUS.APPROVED;
  }

  if (status === APPROVAL_STATUS.REJECTED) {
    return APPROVAL_STATUS.REJECTED;
  }

  return APPROVAL_STATUS.PENDING;
}

function parseJsonPayload(raw: string): InferenceResponse {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Model service returned invalid JSON.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Model service returned invalid response shape.");
  }

  const candidate = parsed as Partial<InferenceResponse>;
  const status = candidate.status;

  if (status !== "success" && status !== "partial" && status !== "failed") {
    throw new Error("Model service response missing a valid status.");
  }

  return {
    status,
    message: typeof candidate.message === "string" ? candidate.message : "Prediction completed.",
    upload_id: typeof candidate.upload_id === "string" ? candidate.upload_id : null,
    supported_assays: Array.isArray(candidate.supported_assays)
      ? candidate.supported_assays.filter((item): item is string => typeof item === "string")
      : [],
    unsupported_assays: Array.isArray(candidate.unsupported_assays)
      ? candidate.unsupported_assays.filter((item): item is string => typeof item === "string")
      : [],
    predictions: Array.isArray(candidate.predictions)
      ? (candidate.predictions as InferencePrediction[])
      : []
  };
}

async function runPythonInference(inputPath: string, outputPath: string, userId: string): Promise<InferenceResponse> {
  const pythonBin = process.env.PICU_PYTHON_BIN ?? "python3";
  const pythonProjectRoot = process.env.PICU_PYTHON_PROJECT_ROOT ?? path.resolve(process.cwd(), "..");
  const scriptPath = path.resolve(pythonProjectRoot, "inference_api.py");

  return new Promise((resolve, reject) => {
    const child = spawn(
      pythonBin,
      ["-u", scriptPath, "--input", inputPath, "--output", outputPath, "--user-id", userId],
      {
        cwd: pythonProjectRoot,
        env: process.env
      }
    );

    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      reject(new Error(`Failed to start python inference process: ${error.message}`));
    });

    child.on("close", async (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || `Python inference exited with code ${code ?? "unknown"}.`));
        return;
      }

      try {
        const outputRaw = await fs.readFile(outputPath, "utf8");
        const parsed = parseJsonPayload(outputRaw);
        resolve(parsed);
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Failed to parse inference output."));
      }
    });
  });
}

export async function POST(request: Request) {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "You must be signed in to run predictions." }, { status: 401 });
  }

  const profileResult = await supabase
    .from(DB_TABLES.PROFILES)
    .select("approval_status,hospital_id")
    .eq("id", user.id)
    .maybeSingle();
  const profile = profileResult.data as ProfileGateRecord | null;

  if (profileResult.error) {
    return NextResponse.json({ error: "Unable to validate account approval status." }, { status: 500 });
  }

  if (!profile || normalizeStatus(profile.approval_status) !== APPROVAL_STATUS.APPROVED) {
    return NextResponse.json({ error: "Your account is not approved for prediction access." }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No dataset file was provided." }, { status: 400 });
  }

  const originalName = file.name.trim();

  if (!originalName.toLowerCase().endsWith(".csv")) {
    return NextResponse.json({ error: "Only CSV files are supported for prediction." }, { status: 400 });
  }

  if (file.size === 0) {
    return NextResponse.json({ error: "The selected file is empty." }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return NextResponse.json(
      { error: `File is too large. Limit is ${Math.floor(MAX_UPLOAD_SIZE_BYTES / 1024 / 1024)} MB.` },
      { status: 413 }
    );
  }

  const requestId = randomUUID();
  const tempDir = path.join(os.tmpdir(), "picu-predict", requestId);
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]+/g, "_");
  const inputPath = path.join(tempDir, `${Date.now()}_${safeName}`);
  const outputPath = path.join(tempDir, "result.json");

  try {
    await fs.mkdir(tempDir, { recursive: true });
    const fileBuffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(inputPath, fileBuffer);

    const inferenceResult = await runPythonInference(inputPath, outputPath, user.id);

    const datasetInsert = await supabase
      .from(DB_TABLES.DATASETS)
      .insert({
        owner_user_id: user.id,
        hospital_id: profile.hospital_id,
        file_name: originalName,
        storage_path: null
      })
      .select("id")
      .maybeSingle();

    const datasetId = datasetInsert.data?.id ?? null;
    if (datasetInsert.error) {
      console.error("[predict] Failed to store dataset metadata", {
        userId: user.id,
        fileName: originalName,
        error: datasetInsert.error.message
      });
    }

    if (datasetId) {
      const jobInsert = await supabase
        .from(DB_TABLES.PREDICTION_JOBS)
        .insert({
          dataset_id: datasetId,
          status: inferenceResult.status
        })
        .select("id")
        .maybeSingle();

      const predictionJobId = jobInsert.data?.id ?? null;
      if (jobInsert.error) {
        console.error("[predict] Failed to store prediction job", {
          userId: user.id,
          datasetId,
          error: jobInsert.error.message
        });
      }

      if (predictionJobId) {
        const summaryPayload: Json = {
          message: inferenceResult.message,
          supported_assays: inferenceResult.supported_assays,
          unsupported_assays: inferenceResult.unsupported_assays,
          predictions_count: inferenceResult.predictions.length
        };

        const resultInsert = await supabase.from(DB_TABLES.PREDICTION_RESULTS).insert({
          prediction_job_id: predictionJobId,
          result_path: null,
          summary: summaryPayload
        });

        if (resultInsert.error) {
          console.error("[predict] Failed to store prediction result summary", {
            userId: user.id,
            predictionJobId,
            error: resultInsert.error.message
          });
        }
      }
    }

    if (inferenceResult.status === "failed") {
      return NextResponse.json(
        {
          error: inferenceResult.message || "Prediction failed.",
          details: inferenceResult
        },
        { status: 422 }
      );
    }

    return NextResponse.json(inferenceResult, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected inference failure.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}
