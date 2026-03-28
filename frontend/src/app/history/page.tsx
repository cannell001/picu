"use client";

import Link from "next/link";
import { useState } from "react";

type HistoryRecord = {
  id: string;
  datasetName: string;
  patientLabel: string;
  uploadedAt: string;
  predictionType: string;
  uploadedBy: string;
  summary: {
    cmv: number;
    ebv: number;
    other: number;
    confidence: string;
    dominant: string;
    modelNote: string;
  };
};

const mockHistoryRecords: HistoryRecord[] = [
  {
    id: "history-001",
    datasetName: "patient_A_assay_batch_01.csv",
    patientLabel: "Patient A",
    uploadedAt: "2026-03-01",
    predictionType: "CMV and EBV",
    uploadedBy: "Dr. Emily Carter",
    summary: {
      cmv: 78,
      ebv: 14,
      other: 8,
      confidence: "High",
      dominant: "CMV likelihood",
      modelNote: "Prediction profile aligns with prior CMV-positive assays.",
    },
  },
  {
    id: "history-002",
    datasetName: "patient_B_cmv_panel.csv",
    patientLabel: "Patient B",
    uploadedAt: "2026-03-03",
    predictionType: "CMV",
    uploadedBy: "Dr. Aiden Brooks",
    summary: {
      cmv: 64,
      ebv: 22,
      other: 14,
      confidence: "Moderate",
      dominant: "CMV likelihood",
      modelNote: "Further review recommended due to mixed viral signal.",
    },
  },
  {
    id: "history-003",
    datasetName: "pediatric_case_204_prediction.csv",
    patientLabel: "Case 204",
    uploadedAt: "2026-03-06",
    predictionType: "EBV",
    uploadedBy: "Dr. Sophia Nguyen",
    summary: {
      cmv: 26,
      ebv: 61,
      other: 13,
      confidence: "Moderate",
      dominant: "EBV likelihood",
      modelNote: "Partial prediction generated for unsupported chemical subset.",
    },
  },
  {
    id: "history-004",
    datasetName: "viral_assay_patient_MR102.csv",
    patientLabel: "MR102",
    uploadedAt: "2026-03-08",
    predictionType: "CMV and EBV",
    uploadedBy: "Dr. Liam Patel",
    summary: {
      cmv: 38,
      ebv: 47,
      other: 15,
      confidence: "Moderate",
      dominant: "EBV likelihood",
      modelNote: "Borderline distribution with stronger EBV tendency.",
    },
  },
];

export default function HistoryPage() {
  const [expandedId, setExpandedId] = useState<string | null>(mockHistoryRecords[0]?.id ?? null);

  const toggleExpanded = (id: string) => {
    setExpandedId((previous) => (previous === id ? null : id));
  };

  return (
    <main className="history-page">
      <section className="history-header" aria-labelledby="history-page-title">
        <Link href="/dashboard" className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="history-page-title" className="upload-page-title">
          History Record
        </h1>
        <p className="muted upload-page-description">
          Review uploaded datasets and expand each record to view prediction summaries.
        </p>
      </section>

      <section className="history-panel" aria-label="History records list">
        <div className="history-panel-heading">
          <h2>Uploaded Dataset History</h2>
          <p className="muted">Expand a record to preview percentage-based prediction output.</p>
        </div>

        {mockHistoryRecords.length === 0 ? (
          <p className="history-empty-state">No history records available yet.</p>
        ) : (
          <ul className="history-list">
            {mockHistoryRecords.map((record) => {
              const isExpanded = expandedId === record.id;

              return (
                <li key={record.id} className="history-item">
                  <article className="history-card">
                    <div className="history-main-grid">
                      <div className="history-cell history-cell-name">
                        <span className="history-label">Dataset</span>
                        <p>{record.datasetName}</p>
                      </div>
                      <div className="history-cell">
                        <span className="history-label">Patient</span>
                        <p>{record.patientLabel}</p>
                      </div>
                      <div className="history-cell">
                        <span className="history-label">Date Uploaded</span>
                        <p>{record.uploadedAt}</p>
                      </div>
                      <div className="history-cell">
                        <span className="history-label">Prediction Type</span>
                        <p>{record.predictionType}</p>
                      </div>
                      <div className="history-cell">
                        <span className="history-label">Uploaded by</span>
                        <p>{record.uploadedBy}</p>
                      </div>
                    </div>

                    <button
                      className="btn btn-ghost history-toggle"
                      type="button"
                      onClick={() => toggleExpanded(record.id)}
                      aria-expanded={isExpanded}
                      aria-controls={`history-preview-${record.id}`}
                    >
                      {isExpanded ? "Collapse Summary" : "Expand Summary"}
                    </button>

                    {isExpanded && (
                      <div id={`history-preview-${record.id}`} className="history-preview" role="region">
                        <div className="history-metric-grid">
                          <div className="history-metric-card">
                            <span>CMV prediction</span>
                            <strong>{record.summary.cmv}%</strong>
                          </div>
                          <div className="history-metric-card">
                            <span>EBV prediction</span>
                            <strong>{record.summary.ebv}%</strong>
                          </div>
                          <div className="history-metric-card">
                            <span>Other / Unknown</span>
                            <strong>{record.summary.other}%</strong>
                          </div>
                        </div>

                        <div className="history-preview-details">
                          <p>
                            <span className="history-detail-label">Prediction confidence:</span> {record.summary.confidence}
                          </p>
                          <p>
                            <span className="history-detail-label">Dominant likelihood:</span> {record.summary.dominant}
                          </p>
                          <p>
                            <span className="history-detail-label">Model note:</span> {record.summary.modelNote}
                          </p>
                        </div>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
