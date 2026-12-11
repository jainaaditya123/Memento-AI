
from pathlib import Path
import math

import cv2
import numpy as np
from fastapi import APIRouter, Query

router = APIRouter()

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

def analyze_photo(image_path: Path):
    image = cv2.imread(str(image_path))

    if image is None:
        return None

    height, width = image.shape[:2]

    # 1. Sharpness / Blur analysis
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    sharpness_score = min(
        100.0,
        (math.log1p(sharpness) / math.log1p(500)) * 100
    )

    # 2. Brightness analysis
    brightness = float(np.mean(gray))
    exposure_score = max(
        0.0,
        100.0 - abs(brightness - 127.5) * 0.78
    )

    # 3. Resolution analysis
    megapixels = (width * height) / 1_000_000
    resolution_score = min(100.0, (megapixels / 12) * 100)

    # 4. Overall quality score
    quality_score = (
        sharpness_score * 0.55
        + exposure_score * 0.25
        + resolution_score * 0.20
    )

    return {
        "filename": image_path.name,
        "url": f"/api/media/{image_path.name}",
        "width": width,
        "height": height,
        "megapixels": round(megapixels, 2),
        "sharpness": round(sharpness, 2),
        "brightness": round(brightness, 2),
        "sharpness_score": round(sharpness_score, 2),
        "exposure_score": round(exposure_score, 2),
        "resolution_score": round(resolution_score, 2),
        "quality_score": round(quality_score, 2),
    }

@router.get("/api/best-shots")
def get_best_shots(limit: int = Query(default=30, ge=1, le=100)):
    if not UPLOAD_DIR.exists():
        return {
            "total_analyzed": 0,
            "total_selected": 0,
            "best_shots": []
        }

    results = []

    for image_path in UPLOAD_DIR.iterdir():
        if image_path.suffix.lower() not in ALLOWED_EXTENSIONS:
            continue

        try:
            result = analyze_photo(image_path)

            if result:
                results.append(result)

        except Exception:
            continue

    results.sort(
        key=lambda photo: photo["quality_score"],
        reverse=True
    )

    best_shots = results[:limit]

    return {
        "message": "Best Shots analysis completed",
        "total_analyzed": len(results),
        "total_selected": len(best_shots),
        "best_shots": best_shots
    }