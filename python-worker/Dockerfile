FROM python:3.11-slim

# Install system dependencies minimal untuk OpenCV, Tesseract (opsional), dan PDF rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    tesseract-ocr \
    tesseract-ocr-ind \
    tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*

# Buat non-root user sesuai standar Hugging Face Spaces (UID 1000)
RUN useradd -m -u 1000 user

# Set environment variables untuk user space & Hugging Face cache
ENV HOME=/home/user \
    PATH="/home/user/.local/bin:$PATH" \
    HF_HOME=/home/user/.cache/huggingface \
    PORT=7860

WORKDIR /app

# Copy requirements terlebih dahulu untuk caching layer pip
COPY --chown=user:user requirements.txt .

# Install dependencies Python sebagai user
USER user
RUN pip install --no-cache-dir --user -r requirements.txt

# Copy seluruh file worker dengan kepemilikan user:user
COPY --chown=user:user . .

EXPOSE 7860

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860}"]
