"""
Download model weights at container start if they are missing.

The Docker image deliberately does not contain the .pth files (they are ~1 GB together).
Provide them in one of two ways:
  1. Mount a volume at /app/ml_models/weights containing the files, or
  2. Set download URLs (any direct HTTPS link, e.g. a GitHub release asset or a signed bucket URL):
       MODEL_URL       -> ml_models/weights/$MODEL_NAME       (default phase4_replay_best.pth)
       TEXT_MODEL_URL  -> ml_models/weights/$TEXT_MODEL_NAME  (default deberta-v3-bestmodel.pth)

Missing weights are not fatal: the API answers 503 "model not available" for that modality.
"""

import os
import shutil
import sys
import urllib.request
from pathlib import Path

WEIGHTS = Path(__file__).resolve().parent.parent / 'ml_models' / 'weights'
JOBS = [
    (os.environ.get('MODEL_NAME', 'phase4_replay_best.pth'), os.environ.get('MODEL_URL', '')),
    (os.environ.get('TEXT_MODEL_NAME', 'deberta-v3-bestmodel.pth'), os.environ.get('TEXT_MODEL_URL', '')),
]


def fetch(name: str, url: str) -> None:
    target = WEIGHTS / name
    if target.exists() and target.stat().st_size > 0:
        print(f'[weights] {name}: present ({target.stat().st_size / 1e6:.0f} MB)')
        return
    if not url:
        print(f'[weights] {name}: MISSING and no download URL set; this model will report 503.')
        return
    WEIGHTS.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(target.suffix + '.part')
    print(f'[weights] {name}: downloading...')
    req = urllib.request.Request(url, headers={'User-Agent': 'dmi-backend-weights-fetch'})
    with urllib.request.urlopen(req, timeout=60) as resp, open(tmp, 'wb') as out:
        shutil.copyfileobj(resp, out, length=8 * 1024 * 1024)
    tmp.replace(target)  # atomic: never leave a half-written .pth in place
    print(f'[weights] {name}: done ({target.stat().st_size / 1e6:.0f} MB)')


if __name__ == '__main__':
    failed = False
    for name, url in JOBS:
        try:
            fetch(name, url)
        except Exception as e:  # keep the API up even if a download fails
            failed = True
            print(f'[weights] {name}: download failed: {e}', file=sys.stderr)
    # Always exit 0: a failed download must not stop the API from starting (that model answers 503).
    sys.exit(0)
