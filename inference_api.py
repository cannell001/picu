import argparse
import json
from pathlib import Path
from typing import Any, Dict, List

from inference_router import analyze_uploaded_files, run_predictions_for_upload


class UploadedFileRef:
    def __init__(self, name: str) -> None:
        self.name = name


def _safe_float(value: Any) -> float | None:
    if value is None:
        return None

    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _normalize_prediction_payload(raw_payload: Dict[str, Any]) -> Dict[str, Any]:
    cmv = raw_payload.get("cmv") if isinstance(raw_payload.get("cmv"), dict) else {}
    ebv = raw_payload.get("ebv") if isinstance(raw_payload.get("ebv"), dict) else {}
    joint = raw_payload.get("joint") if isinstance(raw_payload.get("joint"), dict) else {}

    return {
        "assay": raw_payload.get("assay"),
        "model_used": raw_payload.get("model_used"),
        "cmv": {
            "pred_label": cmv.get("pred_label"),
            "prob_R": _safe_float(cmv.get("prob_R")),
        },
        "ebv": {
            "pred_label": ebv.get("pred_label"),
            "prob_R": _safe_float(ebv.get("prob_R")),
        },
        "joint": {
            "pred_label": joint.get("pred_label"),
            "probs": joint.get("probs") if isinstance(joint.get("probs"), dict) else {},
        },
    }


def run_inference(csv_path: Path, user_id: str, patient_id: str) -> Dict[str, Any]:
    uploaded_ref = UploadedFileRef(name=str(csv_path))
    upload_id, recognized, unsupported, intro_msg = analyze_uploaded_files([uploaded_ref], uploaded_by=user_id, max_files=1)

    if not upload_id:
        return {
            "status": "failed",
            "message": intro_msg,
            "upload_id": None,
            "supported_assays": [],
            "unsupported_assays": unsupported,
            "predictions": [],
        }

    supported_assays = sorted(list(recognized.keys()))

    if not recognized:
        return {
            "status": "failed",
            "message": intro_msg,
            "upload_id": upload_id,
            "supported_assays": supported_assays,
            "unsupported_assays": unsupported,
            "predictions": [],
        }

    run_message, prediction_paths = run_predictions_for_upload(
        upload_id=upload_id,
        recognized_assays=recognized,
        patient_id=patient_id,
    )

    parsed_predictions: List[Dict[str, Any]] = []

    for prediction_path in prediction_paths:
        payload: Dict[str, Any] = {}
        try:
            with open(prediction_path, "r", encoding="utf-8") as file_handle:
                loaded = json.load(file_handle)
                if isinstance(loaded, dict):
                    payload = loaded
        except (OSError, json.JSONDecodeError):
            payload = {}

        parsed_predictions.append(
            {
                "result_path": str(prediction_path),
                "prediction": _normalize_prediction_payload(payload),
            }
        )

    status = "partial" if unsupported else "success"

    return {
        "status": status,
        "message": f"{intro_msg}\n\n{run_message}",
        "upload_id": upload_id,
        "supported_assays": supported_assays,
        "unsupported_assays": unsupported,
        "predictions": parsed_predictions,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Run PICU inference for one CSV file.")
    parser.add_argument("--input", required=True, help="Absolute CSV file path")
    parser.add_argument("--output", required=True, help="Absolute output JSON file path")
    parser.add_argument("--user-id", default="web_user", help="User id for tracking")
    parser.add_argument("--patient-id", default="unknown_patient", help="Patient id override")
    args = parser.parse_args()

    input_path = Path(args.input).resolve()
    output_path = Path(args.output).resolve()

    if not input_path.exists() or not input_path.is_file():
        raise FileNotFoundError(f"Input file does not exist: {input_path}")

    result = run_inference(csv_path=input_path, user_id=args.user_id, patient_id=args.patient_id)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as file_handle:
        json.dump(result, file_handle, indent=2)


if __name__ == "__main__":
    main()
