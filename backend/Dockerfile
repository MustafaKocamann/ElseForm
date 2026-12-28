FROM python:3.13-alpine
RUN apk upgrade --no-cache
RUN python -m pip uninstall -y pip
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN --mount=from=ghcr.io/astral-sh/uv:0.11.16,source=/uv,target=/bin/uv \
    uv sync --frozen --no-dev --no-cache
COPY app/ app/
COPY alembic.ini ./
COPY migrations/ migrations/
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
RUN mkdir -p /app/photos/v1 && chown -R 10001 /app/photos && chmod 700 /app/photos /app/photos/v1
USER 10001
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--timeout-keep-alive", "65"]
