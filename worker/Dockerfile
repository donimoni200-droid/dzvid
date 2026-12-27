# ─── DzVid video worker (ffmpeg) ────────────────────────────────────────────
FROM node:24-alpine AS base
# ffmpeg (with freetype for the drawtext watermark) + fonts for Arabic-safe
# rendering of the watermark text.
RUN apk add --no-cache ffmpeg font-noto font-noto-base

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY prisma ./prisma
COPY worker ./worker
COPY src/server/storage.ts ./src/server/storage.ts
COPY tsconfig.json ./
# Prisma client generation needs the schema at build time.
RUN npx prisma generate
# Use the system ffmpeg binary.
ENV FFMPEG_PATH=/usr/bin/ffmpeg
CMD ["npx", "tsx", "worker/index.ts"]
