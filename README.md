# SynthScope

**See through synthetic media.** SynthScope checks whether images, videos and text are authentic or
AI-generated, and shows *why*: a confidence score, an attention heatmap and a plain-language explanation.

| Modality | Model | How it works |
|---|---|---|
| Image | Vision Transformer (ViT-Base/16, fine-tuned) | 224 × 224 input → real / fake probability + attention-rollout & gradient heatmap |
| Video | Same ViT, frame by frame | 1 frame / second (max 30) → synthetic if ≥ 50 % of frames are; heatmaps for the most suspicious frames |
| Text | DeBERTa-v3-base + classifier head | human vs AI-generated; long texts scored in overlapping sections |

Results below 60 % confidence are reported as **uncertain** instead of forcing a verdict.

Also included: user accounts (JWT), analysis history and dashboard, a community **forum**, a moderated public
**archive** of analysed media, a **knowledge base** and an interactive **demo**.

## Repository layout

```
frontend/   Next.js 15 · React 19 · Tailwind v4 · three.js (3D hero) · motion
backend/    Django 5 · Django REST Framework · PyTorch · transformers
```

## Run locally

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows  (macOS/Linux: source venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env           # then set DEBUG=True and your database settings
python manage.py migrate
python manage.py createsuperuser # optional: access /admin to moderate the archive
python manage.py runserver
```

Model weights are **not** stored in git (≈ 1 GB). Put them in `backend/ml_models/weights/`:

- `phase4_replay_best.pth`: image/video ViT
- `deberta-v3-bestmodel.pth`: text detector

Without them the API still runs and returns `503 model unavailable` for that modality.

### Frontend

```bash
cd frontend
npm install
copy .env.example .env.local     # NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
npm run dev                      # http://localhost:3000
```

## Tests

```bash
cd backend
python manage.py test --settings=dmi_project.settings_test   # SQLite in memory, no models needed
cd ../frontend
npx tsc --noEmit && npm run lint
```

## Deployment notes

- **Backend (Docker / Railway):** `DEBUG` defaults to `False`, and a strong `SECRET_KEY` is required.
  Weights are fetched at start-up from `MODEL_URL` / `TEXT_MODEL_URL` if they are not mounted.
  Allowed frontend origins go in `CORS_EXTRA_ORIGINS`. See `backend/.env.example`.
- **Frontend (Vercel):** set `NEXT_PUBLIC_API_URL` (and `BACKEND_API_BASE_URL`) to the backend `/api` URL.
  For uploads larger than ~4 MB set `NEXT_PUBLIC_DIRECT_UPLOAD=true` (Vercel caps proxied request bodies).
  See `frontend/.env.example`.

## Limitations

Detectors learn from their training data: new generators, heavy compression and partially edited photos can
fool them, and video frames are scored independently (no motion model). Treat every result as one piece of
evidence, not proof.
