"use client";

import Link from "next/link";

type DatasetRecord = {
  id: string;
  name: string;
  uploadedAt: string;
  predictionType: string;
  status: "Completed" | "Partial Prediction" | "Ready to Download";
  note: string;
};

const mockDatasets: DatasetRecord[] = [
  {
    id: "dataset-001",
    name: "assay_prediction_01.csv",
    uploadedAt: "2026-03-02",
    predictionType: "CMV Prediction CSV",
    status: "Completed",
    note: "CMV model result generated for ICU batch A.",
  },
  {
    id: "dataset-002",
    name: "patient_batch_cmv_results.csv",
    uploadedAt: "2026-03-04",
    predictionType: "CMV Prediction CSV",
    status: "Ready to Download",
    note: "Final prediction export prepared for review.",
  },
  {
    id: "dataset-003",
    name: "ebv_prediction_output_march.csv",
    uploadedAt: "2026-03-06",
    predictionType: "EBV Prediction CSV",
    status: "Partial Prediction",
    note: "Partial output due to unsupported chemical features.",
  },
  {
    id: "dataset-004",
    name: "viral_assay_results_set_04.csv",
    uploadedAt: "2026-03-08",
    predictionType: "CMV and EBV Prediction CSV",
    status: "Completed",
    note: "Combined assay result set for ward cohort 04.",
  },
];

function createMockCsv(record: DatasetRecord): string {
  const rows = [
    ["dataset_name", "prediction_type", "status", "uploaded_at", "note"],
    [record.name, record.predictionType, record.status, record.uploadedAt, record.note],
  ];

  return rows.map((row) => row.map((cell) => `"${cell.replaceAll("\"", "\"\"")}"`).join(",")).join("\n");
}

export default function RetrievePage() {
  const handleDownload = (record: DatasetRecord) => {
    const csv = createMockCsv(record);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = record.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="retrieve-page">
      <section className="retrieve-header" aria-labelledby="retrieve-page-title">
        <Link href="/dashboard" className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="retrieve-page-title" className="upload-page-title">
          Retrieve Data
        </h1>
        <p className="muted upload-page-description">
          Access previously uploaded prediction datasets and download result files.
        </p>
      </section>

      <section className="retrieve-panel" aria-label="Prediction dataset list">
        <div className="retrieve-panel-heading">
          <h2>Prediction Datasets</h2>
          <p className="muted">Browse prior prediction outputs and download CSV records.</p>
        </div>

        {mockDatasets.length === 0 ? (
          <p className="retrieve-empty-state">No prediction datasets available yet.</p>
        ) : (
          <div className="retrieve-table-wrap" role="region" aria-label="Prediction datasets table">
            <table className="retrieve-table">
              <thead>
                <tr>
                  <th>Dataset Name</th>
                  <th>Date Uploaded</th>
                  <th>Prediction Type</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {mockDatasets.map((record) => (
                  <tr key={record.id}>
                    <td className="retrieve-name-cell">{record.name}</td>
                    <td>{record.uploadedAt}</td>
                    <td>{record.predictionType}</td>
                    <td>
                      <span className={`status-chip ${record.status.toLowerCase().replace(/\s+/g, "-")}`}>
                        {record.status}
                      </span>
                    </td>
                    <td>{record.note}</td>
                    <td>
                      <button className="btn btn-primary retrieve-download-btn" type="button" onClick={() => handleDownload(record)}>
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
