import Link from "next/link";

export default function AboutPage() {
  return (
    <main className="about-page">
      <section className="about-header" aria-labelledby="about-page-title">
        <Link href="/dashboard" className="upload-project-link">
          PICU Diagnosis &amp; Analysis
        </Link>
        <h1 id="about-page-title" className="upload-page-title">
          About the Project
        </h1>
        <p className="muted upload-page-description">
          Learn about the PICU Diagnosis &amp; Analysis system, how the prediction model was built, and the team behind
          the project.
        </p>
      </section>

      <section className="about-panel" aria-labelledby="project-summary-title">
        <h2 id="project-summary-title">Project Summary</h2>
        <p>
          PICU Diagnosis &amp; Analysis is a clinical decision-support platform designed for pediatric intensive care
          workflows. It helps clinicians and hospital teams organize assay datasets and move them through a structured
          viral prediction process.
        </p>
        <p>
          The system focuses on the challenge of turning assay results into clear, actionable insights for conditions
          such as CMV and EBV. At a high level, users upload datasets, preview and validate records, run the model
          prediction workflow, retrieve generated prediction files, and review historical uploads in one place.
        </p>
        <p>
          The platform is built to support pediatric ICU analysis with consistent data handling and transparent
          prediction summaries, improving how clinicians review evidence and make time-sensitive decisions.
        </p>
      </section>

      <section className="about-panel" aria-labelledby="model-title">
        <h2 id="model-title">How the Prediction Model Was Built</h2>
        <p>
          The model development process starts with patient assay data. Datasets are cleaned, standardized, and
          structured so measurements can be compared consistently across cases.
        </p>
        <p>
          From there, informative features are extracted from assay measurements and prepared for supervised
          classification tasks. Training data is separated into development and evaluation sets to support reliable
          model validation.
        </p>
        <p>
          The workflow follows common biomedical machine learning practices, including feature-based classification
          approaches such as logistic-style and tree-based model families where appropriate. The resulting prediction
          outputs are designed to summarize likely viral patterns, confidence indicators, and clinically interpretable
          results for CMV and EBV-oriented analysis.
        </p>
      </section>

      <section className="about-panel" aria-labelledby="team-title">
        <h2 id="team-title">Our Team</h2>
        <p>
          This project is a collaborative academic effort across software engineering, machine learning, and healthcare
          data interpretation. Team members worked together to design the platform architecture, build the prediction
          pipeline, and deliver a usable clinical interface.
        </p>
        <p>
          The journey began with early planning sessions to define project scope, data requirements, and user needs.
          We then moved through architecture design, model pipeline implementation, frontend development, and repeated
          rounds of testing and iteration.
        </p>
        <p>
          Over multiple development phases, the system evolved from concept to a structured workflow that can be
          extended for hospital-scale usage. This iterative process continues to guide improvements in usability,
          model transparency, and integration readiness.
        </p>
      </section>
    </main>
  );
}
