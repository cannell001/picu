# inference_router.py
import os
import re
from pathlib import Path
from typing import List, Dict, Tuple, Optional
import pandas as pd
import json
from datetime import datetime

# ------------------------------------------------------------
# Paths (cross platform, no hardcoded C:\ path)
# ------------------------------------------------------------
PROJECT_ROOT = Path(__file__).resolve().parent
MODEL_DIR = PROJECT_ROOT / "models_joblibs"
TEMP_DATA_DIR = PROJECT_ROOT / "temp_data"

TEMP_DATA_DIR.mkdir(parents=True, exist_ok=True)
MODEL_DIR.mkdir(parents=True, exist_ok=True)


def _extract_chemical_from_joblib_name(stem: str) -> Optional[str]:
    """
    Your joblibs look like:
      cmv_rf_secTot_awk_10mo_i5099_Hemoglobin_cE_aBMLs.joblib

    Best signal is the segment after i#### and before _cE
      i5099_Hemoglobin_cE  -> Hemoglobin
    """
    m = re.search(r"_i\d+_([A-Za-z]+)_cE", stem)
    if m:
        return m.group(1).lower()

    # fallback: try to find a capitalized word like Hemoglobin
    m2 = re.search(r"_([A-Z][a-zA-Z]+)_", stem)
    if m2:
        return m2.group(1).lower()

    return None


def get_available_assays() -> List[str]:
    """
    Returns chemical names we have trained models for, in lowercase
    Example: ['hemoglobin', 'glucose', 'potassium']
    """
    if not MODEL_DIR.is_dir():
        return []

    assays = set()
    for f in MODEL_DIR.glob("*.joblib"):
        chem = _extract_chemical_from_joblib_name(f.stem)
        if chem:
            assays.add(chem)

    return sorted(list(assays))


def analyze_uploaded_files(
    file_objs: List,
    uploaded_by: str = "demo_user",
    max_files: int = 10,
) -> Tuple[Optional[str], Dict[str, List[Path]], List[str], str]:
    """
    Bulk upload routing:
      - reads up to max_files CSVs
      - requires column Type
      - splits each CSV by Type into temp CSVs per supported chemical

    Returns:
      upload_id
      recognized_assays_data  dict: chemical -> list of temp CSV paths
      unsupported_chemicals   list of chemicals in the upload without models
      intro_msg               text for GUI
    """
    if not file_objs:
        return None, {}, [], "No files uploaded."

    file_objs = file_objs[:max_files]
    available_assays = get_available_assays()

    if not available_assays:
        return None, {}, [], "No trained models were found in models_joblibs."

    upload_id = "upload_" + datetime.now().strftime("%Y%m%d_%H%M%S")

    recognized_assays_data: Dict[str, List[Path]] = {}
    unsupported_chemicals: List[str] = []

    for file_obj in file_objs:
        filepath = Path(file_obj.name)

        try:
            df = pd.read_csv(filepath)
        except Exception:
            unsupported_chemicals.append(f"file_read_error:{filepath.name}")
            continue

        if "Type" not in df.columns:
            unsupported_chemicals.append(f"missing_Type_column:{filepath.name}")
            continue

        types = df["Type"].astype(str).str.strip().str.lower().unique()

        for t in types:
            subset = df[df["Type"].astype(str).str.strip().str.lower() == t]

            if t in available_assays:
                out_path = TEMP_DATA_DIR / f"{upload_id}_{t}_{filepath.stem}.csv"
                subset.to_csv(out_path, index=False)
                recognized_assays_data.setdefault(t, []).append(out_path)
            else:
                if t not in unsupported_chemicals:
                    unsupported_chemicals.append(t)

    if recognized_assays_data:
        msg = "Supported assays detected: " + ", ".join(sorted(recognized_assays_data.keys()))
        if unsupported_chemicals:
            msg += "\n\nUnsupported assays detected: " + ", ".join(unsupported_chemicals)
            msg += "\n\nYou can run partial prediction using supported assays only."
        else:
            msg += "\n\nAll assays in the upload are supported."
        return upload_id, recognized_assays_data, unsupported_chemicals, msg

    if unsupported_chemicals:
        msg = "No supported assays found in the upload.\n\nDetected but unsupported: " + ", ".join(unsupported_chemicals)
        return upload_id, {}, unsupported_chemicals, msg

    return upload_id, {}, [], "Upload did not contain valid assay data."


def run_predictions_for_upload(
    upload_id: str,
    recognized_assays: Dict[str, List[Path]],
    patient_id: str = "unknown_patient",
) -> Tuple[str, List[Path]]:
    """
    For now this creates prediction JSONs (stub).
    Later you replace the stub with real joblib loading and predict_proba.

    Output JSON format is stable so the GUI can display it.
    """
    pred_json_paths: List[Path] = []

    if not recognized_assays:
        return "No supported assays to predict.", pred_json_paths

    for assay, paths in recognized_assays.items():
        model_files = list(MODEL_DIR.glob(f"*_{assay.capitalize()}_cE*.joblib"))
        model_used = model_files[0].name if model_files else "model_not_found"

        for p in paths:
            pred_path = TEMP_DATA_DIR / f"{upload_id}_{p.stem}_pred.json"

            stub = {
                "upload_id": upload_id,
                "patient_id": patient_id,
                "assay": assay,
                "model_used": model_used,
                "cmv": {"pred_label": "N", "prob_R": 0.10},
                "ebv": {"pred_label": "N", "prob_R": 0.20},
                "joint": {
                    "pred_label": "NN",
                    "probs": {"NN": 0.70, "NR": 0.10, "RN": 0.15, "RR": 0.05},
                },
            }

            with open(pred_path, "w", encoding="utf-8") as f:
                json.dump(stub, f, indent=2)

            pred_json_paths.append(pred_path)

    return f"Generated {len(pred_json_paths)} prediction files.", pred_json_paths
