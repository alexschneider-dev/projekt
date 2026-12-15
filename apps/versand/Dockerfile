FROM node:22-bookworm-slim AS dokumentation
WORKDIR /docs
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit


FROM python:3.13-slim-bookworm AS basis
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PATH="/app/.venv/bin:$PATH"
WORKDIR /app
RUN pip install --no-cache-dir uv==0.13.15
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY --from=dokumentation /docs/node_modules/swagger-ui-dist/ ./node_modules/swagger-ui-dist/
COPY alembic.ini .
COPY migrationen migrationen
COPY versand versand

FROM basis AS dev
RUN uv sync --frozen
COPY tests tests
USER 10001
CMD ["uvicorn", "versand.main:app", "--host", "0.0.0.0", "--reload", "--reload-dir", "versand"]

FROM basis AS test
USER 10001
CMD ["uvicorn", "versand.main:app", "--host", "0.0.0.0"]
