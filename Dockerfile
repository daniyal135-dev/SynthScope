FROM python:3.12-slim

WORKDIR /app

# Install system dependencies (including OpenCV libraries)
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face cache inside the image: the DeBERTa tokenizer/config are fetched at build time,
# so no model files are downloaded while serving requests.
ENV HF_HOME=/app/.hf-cache \
    PYTHONUNBUFFERED=1

# Upgrade pip
RUN pip install --upgrade pip setuptools wheel

# Copy requirements — install order matters for image size:
# grad-cam / transformers pull torch from PyPI (CUDA ~2GB+) if torch is not already installed.
# Install CPU-only PyTorch FIRST, then the rest (excluding torch/torchvision lines).
COPY requirements.txt .

RUN pip install --default-timeout=1000 --retries 10 \
    torch torchvision \
    --index-url https://download.pytorch.org/whl/cpu

RUN pip install --default-timeout=1000 --retries 10 \
    $(grep -v "^torch" requirements.txt | grep -v "^torchvision" | grep -v "^#" | sed '/^[[:space:]]*$/d' | tr '\n' ' ')

# Cache the small DeBERTa-v3 tokenizer + config (the fine-tuned weights come from ml_models/weights)
RUN python -c "from transformers import AutoConfig, AutoTokenizer; AutoConfig.from_pretrained('microsoft/deberta-v3-base'); AutoTokenizer.from_pretrained('microsoft/deberta-v3-base')"

COPY . .

RUN chmod +x /app/start-railway.sh

# Railway: do not set a custom "Start Command" in the dashboard that skips this script,
# or migrations will never run and auth tables (users_user) will be missing.
CMD ["/bin/sh", "/app/start-railway.sh"]

