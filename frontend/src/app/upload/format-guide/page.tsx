import Link from "next/link";
import { APP_ROUTES } from "@/lib/constants/routes";

const requiredRules = [
  {
    title: "Use a real CSV file",
    description: "Upload files saved as .csv with a single header row. Excel workbooks such as .xlsx are not accepted."
  },
  {
    title: "Include a Type column",
    description: "The upload router currently requires a column named Type with that exact capitalization."
  },
  {
    title: "Fill Type on every data row",
    description: "Each row should name the assay in Type. Values are trimmed and matched case-insensitively."
  },
  {
    title: "Keep row data tabular",
    description: "Do not include title rows, merged cells, comments between rows, or extra footer text at the bottom of the file."
  }
];

const datatypeGuidance = [
  {
    field: "Type",
    expected: "Text",
    notes: "Required. Example: Hemoglobin."
  },
  {
    field: "hadmID / subjectID",
    expected: "Identifier",
    notes: "Keep as plain text or integer-style values. Do not add commas or labels inside the cell."
  },
  {
    field: "value / valueNUM",
    expected: "Numeric",
    notes: "Store numbers as raw numeric values. Put units such as g/L in valueUOM, not inside the number."
  },
  {
    field: "chartTIME / admitTIME / dischargeTIME",
    expected: "Datetime text",
    notes: "Use one consistent timestamp format across the file."
  },
  {
    field: "chartTIME_tot_sec / hadmAGE_at_chartTIME_tot_sec",
    expected: "Numeric",
    notes: "These should stay numeric if your export includes them."
  }
];

const faqItems = [
  {
    question: "What happens if Type is missing?",
    answer: "The current backend rejects that file before prediction and reports a missing Type column."
  },
  {
    question: "Can one file contain more than one assay?",
    answer: "Yes. The system splits rows by Type and can run partial prediction on supported assays found in the same file."
  },
  {
    question: "Do Type values need exact capitalization?",
    answer: "No. Type values are normalized for case and surrounding spaces, but the header itself still needs to be Type."
  },
  {
    question: "What if my assay is not supported yet?",
    answer: "Unsupported assay names are reported back to the user. Supported rows can still run if at least one recognized assay is present."
  },
  {
    question: "Can I leave blanks in optional columns?",
    answer: "Usually yes, but keep required routing fields populated and avoid mixing text into numeric measurement columns."
  }
];

const preferredExample = `Type,hadmID,cE_code,subjectID,chartTIME,value,valueNUM,valueUOM,flag,chartTIME_tot_sec
Hemoglobin,106746,nN,6739,2093-03-24 17:58:46,176,176.0,g/L,z,4426
Hemoglobin,106746,nN,6739,2093-03-25 11:15:31,126,126.0,g/L,z,66631
Hemoglobin,106746,nN,6739,2093-03-30 09:53:44,180,180.0,g/L,z,493724`;

const conversionExample = `Before upload
hadmID,cE_code,subjectID,chartTIME,value,valueNUM,valueUOM,flag,chartTIME_tot_sec
106746,nN,6739,2093-03-24 17:58:46,176,176.0,g/L,z,4426

After adding the required routing column
Type,hadmID,cE_code,subjectID,chartTIME,value,valueNUM,valueUOM,flag,chartTIME_tot_sec
Hemoglobin,106746,nN,6739,2093-03-24 17:58:46,176,176.0,g/L,z,4426`;

const commonMistakes = [
  "Using type, TYPE, or assay instead of the exact Type header.",
  "Placing units inside numeric fields, such as 138 g/L in valueNUM.",
  "Uploading spreadsheet exports with blank rows or notes above the header.",
  "Mixing supported and unsupported assay names without checking the Type values.",
  "Saving the file as .xlsx instead of .csv."
];

export default function UploadFormatGuidePage() {
  return (
    <main className="csv-guide-page">
      <section className="csv-guide-header" aria-labelledby="csv-guide-title">
        <Link href={APP_ROUTES.DASHBOARD} className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="csv-guide-title" className="upload-page-title">
          CSV Format Guide
        </h1>
        <p className="muted upload-page-description">
          Use this page to prepare upload-ready CSV files with the right headers, assay labels, and value formatting.
        </p>

        <div className="csv-guide-actions">
          <Link href={APP_ROUTES.UPLOAD} className="btn btn-primary">
            Back to Upload
          </Link>
          <Link href={APP_ROUTES.DASHBOARD} className="btn btn-ghost">
            Dashboard
          </Link>
        </div>
      </section>

      <section className="csv-guide-panel csv-guide-hero" aria-labelledby="quick-check-title">
        <div>
          <p className="csv-guide-eyebrow">Quick Check</p>
          <h2 id="quick-check-title">What a valid upload needs right now</h2>
        </div>
        <div className="csv-guide-checklist" role="list" aria-label="CSV quick checklist">
          <p>1. Save the file as `.csv`.</p>
          <p>2. Make sure the first row is the header row.</p>
          <p>3. Add a `Type` column exactly named `Type`.</p>
          <p>4. Put the assay name on every row, for example `Hemoglobin`.</p>
          <p>5. Keep measurement columns numeric and time fields consistent.</p>
        </div>
      </section>

      <section className="csv-guide-grid" aria-label="CSV formatting details">
        <article className="csv-guide-panel">
          <h2>Required Rules</h2>
          <div className="csv-guide-card-list">
            {requiredRules.map((rule) => (
              <article key={rule.title} className="csv-guide-card">
                <h3>{rule.title}</h3>
                <p>{rule.description}</p>
              </article>
            ))}
          </div>
        </article>

        <article className="csv-guide-panel">
          <h2>Datatype Tips</h2>
          <div className="csv-guide-table-wrap" role="region" aria-label="Datatype guidance table">
            <table className="csv-guide-table">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Expected Type</th>
                  <th>How to format it</th>
                </tr>
              </thead>
              <tbody>
                {datatypeGuidance.map((item) => (
                  <tr key={item.field}>
                    <td>{item.field}</td>
                    <td>{item.expected}</td>
                    <td>{item.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <section className="csv-guide-panel" aria-labelledby="example-title">
        <h2 id="example-title">Preferred Example</h2>
        <p className="muted">
          This project&apos;s assay exports often already contain the clinical columns you need. If they do not include
          `Type`, add it before uploading.
        </p>
        <pre className="csv-guide-code">
          <code>{preferredExample}</code>
        </pre>
      </section>

      <section className="csv-guide-grid" aria-label="CSV conversion help">
        <article className="csv-guide-panel">
          <h2>Converting an Existing Export</h2>
          <p>
            If your source file begins with fields like `hadmID`, `cE_code`, `chartTIME`, and `valueNUM`, the most
            common fix is simply adding `Type` as the first column and filling it for every row.
          </p>
          <pre className="csv-guide-code">
            <code>{conversionExample}</code>
          </pre>
        </article>

        <article className="csv-guide-panel">
          <h2>Common Mistakes</h2>
          <ul className="csv-guide-list">
            {commonMistakes.map((mistake) => (
              <li key={mistake}>{mistake}</li>
            ))}
          </ul>
        </article>
      </section>

      <section className="csv-guide-panel" aria-labelledby="faq-title">
        <h2 id="faq-title">Common Questions</h2>
        <div className="csv-guide-faq">
          {faqItems.map((item) => (
            <article key={item.question} className="csv-guide-faq-item">
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
