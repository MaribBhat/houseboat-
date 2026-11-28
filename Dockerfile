# Multi-stage Dockerfile for New Bombay Heritage Group Of HouseBoats
# Runs Express + SQLite (better-sqlite3) + compiled Vite frontend on port 3000

FROM node:20-bookworm-slim AS builder
WORKDIR /app

# Build tools needed if better-sqlite3 compiles from source on target CPU arch
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.ts tsconfig.json server.ts ./
COPY public ./public
COPY src ./src

RUN npm run build
RUN npm prune --omit=dev

FROM node:20-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOTEL_DB_PATH=/var/data/kashmir_hotel.db
ENV HOTEL_UPLOADS_DIR=/var/data/uploads

# Ensure persistent volume directories exist
RUN mkdir -p /var/data/uploads

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/src/server ./src/server
COPY --from=builder /app/src/shared ./src/shared
COPY scripts ./scripts

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "start"]
