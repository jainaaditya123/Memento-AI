
from pathlib import Path
from collections import defaultdict

import cv2
import numpy as np
from fastapi import APIRouter, Query

router = APIRouter()

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def calculate_phash(image_path: Path):
    image = cv2.imread(str(image_path))

    if image is None:
        return None

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    resized = cv2.resize(gray, (32, 32))
    dct = cv2.dct(np.float32(resized))

    low_frequency = dct[:8, :8]
    values = low_frequency.flatten()

    median = np.median(values[1:])
    bits = values > median

    return bits


def hamming_distance(hash1, hash2):
    return int(np.count_nonzero(hash1 != hash2))


@router.get("/api/duplicates")
def find_duplicates(
    threshold: int = Query(default=8, ge=0, le=20)
):
    if not UPLOAD_DIR.exists():
        return {"total_groups": 0, "duplicate_groups": []}

    images = []

    for path in UPLOAD_DIR.iterdir():
        if path.suffix.lower() not in ALLOWED_EXTENSIONS:
            continue

        try:
            image_hash = calculate_phash(path)

            if image_hash is not None:
                images.append({
                    "filename": path.name,
                    "url": f"/api/media/{path.name}",
                    "hash": image_hash
                })
        except Exception:
            continue

    visited = set()
    groups = []

    for i in range(len(images)):
        if i in visited:
            continue

        group = [images[i]]
        visited.add(i)

        for j in range(i + 1, len(images)):
            if j in visited:
                continue

            distance = hamming_distance(
                images[i]["hash"],
                images[j]["hash"]
            )

            if distance <= threshold:
                group.append(images[j])
                visited.add(j)

        if len(group) > 1:
            groups.append({
                "original": group[0]["filename"],
                "photos": [
                    {
                        "filename": item["filename"],
                        "url": item["url"]
                    }
                    for item in group
                ],
                "duplicate_count": len(group) - 1
            })

    return {
        "message": "Duplicate scan completed",
        "total_scanned": len(images),
        "total_groups": len(groups),
        "duplicate_groups": groups
    }
