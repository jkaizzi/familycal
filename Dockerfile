# Family Hub — single-container build. Docker is optional; `npm run build &&
# npm start` works anywhere Node 20+ runs.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json prisma ./
RUN npm ci --ignore-scripts && npx prisma generate

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate && npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app ./
# Photos + SQLite live here; mount a volume to persist them.
VOLUME /app/data/runtime
EXPOSE 3000
# Create/upgrade the schema and seed defaults on first boot, then serve.
CMD ["sh", "-c", "npx prisma db push --skip-generate && npx tsx prisma/seed.ts && npm start"]
