"use client";

import Link from "next/link";
import { ChangeEvent, DragEvent, useMemo, useRef, useState } from "react";
import { APP_ROUTES } from "@/lib/constants/routes";
import { runPredictionForFile, type InferenceResult } from "@/lib/services/prediction-service";

type FilePreview = {
  id: string;
  name: string;
  rows: string[][];
  file: File;
};

type PredictionOutcome = {
  fileId: string;
  fileName: string;
  result?: InferenceResult;
  error?: string;
};

const MAX_PREVIEW_FILES = 5;
const MAX_PREVIEW_ROWS = 5;

function parseCsvPreview(fileContent: string): string[][] {
  const lines = fileContent
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, MAX_PREVIEW_ROWS);

  return lines.map((line) => line.split(",").map((cell) => cell.trim()));
}

export default function UploadPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<FilePreview[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResults, setAnalysisResults] = useState<PredictionOutcome[]>([]);

  const visiblePreviewFiles = useMemo(() => uploadedFiles.slice(0, MAX_PREVIEW_FILES), [uploadedFiles]);

  const queueFiles = (files: FileList | null) => {
    if (!files) {
      return;
    }

    const nextFiles = Array.from(files).filter((file) => file.name.toLowerCase().endsWith(".csv"));
    setQueuedFiles((previous) => [...previous, ...nextFiles]);
  };

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    queueFiles(event.target.files);
    event.target.value = "";
  };

  const handleDropzoneClick = () => {
    fileInputRef.current?.click();
  };

  const handleDropzoneDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDropzoneDragLeave = () => {
    setIsDragging(false);
  };

  const handleDropzoneDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setIsDragging(false);
    queueFiles(event.dataTransfer.files);
  };

  const handleCancel = () => {
    setQueuedFiles([]);
  };

  const handleUpload = async () => {
    if (queuedFiles.length === 0) {
      setAnalysisError("Select at least one CSV file before uploading.");
      return;
    }

    const parsed = await Promise.all(
      queuedFiles.map(async (file) => {
        const content = await file.text();
        return {
          id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          rows: parseCsvPreview(content),
          file,
        } satisfies FilePreview;
      }),
    );

    setUploadedFiles((previous) => [...previous, ...parsed]);
    setQueuedFiles([]);
    setAnalysisError(null);
  };

  const handleAnalyse = async () => {
    if (uploadedFiles.length === 0) {
      setAnalysisError("No file is ready for analysis. Upload a CSV file first.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResults([]);

    const outcomes: PredictionOutcome[] = [];

    for (const dataset of uploadedFiles) {
      try {
        const result = await runPredictionForFile(dataset.file);
        outcomes.push({
          fileId: dataset.id,
          fileName: dataset.name,
          result,
        });
      } catch (error) {
        outcomes.push({
          fileId: dataset.id,
          fileName: dataset.name,
          error: error instanceof Error ? error.message : "Prediction failed for this file.",
        });
      }
    }

    setAnalysisResults(outcomes);

    if (outcomes.every((item) => item.error)) {
      setAnalysisError("Prediction failed for all files. Please check your dataset format and try again.");
    }

    setIsAnalyzing(false);
  };

  return (
    <main className="upload-page">
      <section className="upload-header" aria-labelledby="upload-page-title">
        <Link href={APP_ROUTES.DASHBOARD} className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="upload-page-title" className="upload-page-title">
          Upload &amp; Predict
        </h1>
        <p className="muted upload-page-description">
          Upload CSV datasets to run the PICU viral diagnosis prediction pipeline.
        </p>
        <div className="upload-guide-callout">
          <div>
            <p className="upload-guide-eyebrow">Need help formatting your file?</p>
            <p className="muted upload-guide-copy">
              Review the CSV format guide for required headers, datatype tips, and examples before uploading.
            </p>
          </div>
          <Link href={APP_ROUTES.UPLOAD_FORMAT_GUIDE} className="btn btn-ghost upload-guide-link">
            View CSV Guide
          </Link>
        </div>
      </section>

      <section className="upload-panel" aria-label="Upload files panel">
        <div className="upload-panel-heading">
          <h2>Upload and attach files</h2>
          <p className="muted">Supported formats: CSV</p>
        </div>

        <input
          ref={fileInputRef}
          className="upload-file-input"
          type="file"
          accept=".csv,text/csv"
          multiple
          onChange={handleFileSelection}
        />

        <button
          className={`upload-dropzone ${isDragging ? "is-dragging" : ""}`}
          type="button"
          aria-label="Upload CSV files"
          onClick={handleDropzoneClick}
          onDragOver={handleDropzoneDragOver}
          onDragLeave={handleDropzoneDragLeave}
          onDrop={handleDropzoneDrop}
        >
          <span className="upload-dropzone-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 15.5V6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M8.6 9.8L12 6.5l3.4 3.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="4" y="16.5" width="16" height="2.5" rx="1.25" fill="currentColor" opacity="0.7" />
            </svg>
          </span>
          <span className="upload-dropzone-title">Click to upload or drag and drop</span>
          <span className="upload-dropzone-subtitle">CSV files only</span>
        </button>

        <div className="upload-preview" aria-label="Uploaded files preview">
          {uploadedFiles.length === 0 ? (
            <p className="upload-empty-state">No files uploaded yet</p>
          ) : (
            <ul className="uploaded-file-list">
              {uploadedFiles.map((file) => (
                <li key={file.id} className="uploaded-file-item">
                  {file.name}
                </li>
              ))}
            </ul>
          )}

          {queuedFiles.length > 0 && (
            <p className="upload-queued-note">{queuedFiles.length} file(s) queued. Click Upload Files to preview.</p>
          )}

          {analysisError && <p className="upload-error-state">{analysisError}</p>}
        </div>

        <div className="upload-actions">
          <button className="btn btn-ghost" type="button" onClick={handleCancel} disabled={isAnalyzing}>
            Cancel
          </button>
          <button className="btn btn-primary" type="button" onClick={handleUpload} disabled={isAnalyzing}>
            Upload Files
          </button>
        </div>
      </section>

      <section className="dataset-preview" aria-labelledby="dataset-preview-title">
        <div className="dataset-preview-header">
          <h2 id="dataset-preview-title">Dataset Preview</h2>
          <p className="muted">Preview uploaded datasets before running model analysis.</p>
        </div>

        {visiblePreviewFiles.length === 0 ? (
          <p className="upload-empty-state">Upload files to see dataset previews.</p>
        ) : (
          <>
            <div className="dataset-preview-grid">
              {visiblePreviewFiles.map((file) => {
                const maxCells = Math.max(1, ...file.rows.map((row) => row.length));

                return (
                  <article key={file.id} className="dataset-card">
                    <h3 className="dataset-card-title">{file.name}</h3>
                    <div className="dataset-table-wrap" role="region" aria-label={`Preview of ${file.name}`}>
                      <table className="dataset-table">
                        <tbody>
                          {file.rows.length > 0 ? (
                            file.rows.map((row, rowIndex) => (
                              <tr key={`${file.id}-row-${rowIndex}`}>
                                {Array.from({ length: maxCells }).map((_, cellIndex) => (
                                  <td key={`${file.id}-row-${rowIndex}-cell-${cellIndex}`}>{row[cellIndex] ?? "-"}</td>
                                ))}
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td className="dataset-table-empty">No preview rows available</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </article>
                );
              })}
            </div>

            {uploadedFiles.length > MAX_PREVIEW_FILES && (
              <p className="dataset-preview-note muted">Showing first 5 files out of {uploadedFiles.length} uploaded files.</p>
            )}
          </>
        )}

        <button className="btn btn-primary analyse-button" type="button" onClick={handleAnalyse} disabled={isAnalyzing}>
          {isAnalyzing ? "Running prediction..." : "Analyse"}
        </button>

        {analysisResults.length > 0 && (
          <div className="prediction-results" aria-live="polite">
            <h3>Prediction Results</h3>
            <ul className="prediction-result-list">
              {analysisResults.map((entry) => (
                <li key={entry.fileId} className="prediction-result-item">
                  <p className="prediction-result-file">{entry.fileName}</p>
                  {entry.error ? (
                    <p className="prediction-result-error">{entry.error}</p>
                  ) : (
                    <>
                      <p className="prediction-result-message">{entry.result?.message}</p>
                      <p className="prediction-result-status">
                        Status: {entry.result?.status === "partial" ? "Partial result" : "Success"}
                      </p>

                      {entry.result?.predictions.length ? (
                        <div className="prediction-grid">
                          {entry.result.predictions.map((predictionItem, predictionIndex) => (
                            <article
                              key={`${entry.fileId}-${predictionItem.result_path}-${predictionIndex}`}
                              className="prediction-card"
                            >
                              <h4>{predictionItem.prediction.assay ?? "Unknown assay"}</h4>
                              <p>CMV: {predictionItem.prediction.cmv.pred_label ?? "-"}</p>
                              <p>
                                CMV confidence: 
                                {predictionItem.prediction.cmv.prob_R !== null
                                  ? ` ${(predictionItem.prediction.cmv.prob_R * 100).toFixed(1)}%`
                                  : " -"}
                              </p>
                              <p>EBV: {predictionItem.prediction.ebv.pred_label ?? "-"}</p>
                              <p>
                                EBV confidence: 
                                {predictionItem.prediction.ebv.prob_R !== null
                                  ? ` ${(predictionItem.prediction.ebv.prob_R * 100).toFixed(1)}%`
                                  : " -"}
                              </p>
                              <p>Joint: {predictionItem.prediction.joint.pred_label ?? "-"}</p>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <p className="prediction-result-error">No prediction rows were returned by the model.</p>
                      )}

                      {entry.result?.unsupported_assays.length ? (
                        <p className="prediction-result-warning">
                          Unsupported assays: {entry.result.unsupported_assays.join(", ")}
                        </p>
                      ) : null}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </main>
  );
}
