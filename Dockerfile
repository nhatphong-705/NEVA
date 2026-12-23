FROM node:22-slim AS web-build

WORKDIR /app

COPY package.json package-lock.json ./
COPY scripts/prepare-chart.cjs ./scripts/prepare-chart.cjs
COPY src/charts ./src/charts
RUN npm ci

COPY . .
RUN npm run build:web


FROM node:22-slim AS runtime

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-pip \
    && rm -rf /var/lib/apt/lists/*

COPY AI_MODEL/research/msft_month_baseline/requirements.txt /tmp/risk-requirements.txt
RUN python3 -m pip install --break-system-packages --no-cache-dir \
    --index-url https://download.pytorch.org/whl/cpu \
    --extra-index-url https://pypi.org/simple \
    torch \
    && python3 -m pip install --break-system-packages --no-cache-dir \
    -r /tmp/risk-requirements.txt exchange-calendars databento requests

COPY package.json package-lock.json ./
COPY app.json index.js ./
COPY --from=web-build /app/node_modules ./node_modules
COPY --from=web-build /app/dist ./dist
COPY --from=web-build /app/src ./src
COPY --from=web-build /app/shared ./shared
COPY --from=web-build /app/server ./server
COPY --from=web-build /app/AI_MODEL ./AI_MODEL
COPY --from=web-build /app/scripts ./scripts

ENV NODE_ENV=production \
    PORT=8787 \
    NEVA_BIND_HOST=0.0.0.0 \
    NEVA_DATABASE=/app/data/.neva.sqlite \
    NEVA_PYTHON=/usr/bin/python3

EXPOSE 8787

CMD ["node", "server/index.js", "--web"]
