# syntax=docker/dockerfile:1

# This project is a server app: the API needs route handlers, Prisma and a
# database, so it is published from this image rather than as static files.
# `next start` listens on $PORT (8080 in the runtime), and the schema is applied
# on boot so a fresh database needs no manual migration step.

FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g pnpm@12.21.0
WORKDIR /app

FROM base AS deps
# The schema is needed here because `postinstall` runs `prisma generate`.
# The lockfile predates the auth and test dependencies, so it is resolved here.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
RUN pnpm install --no-frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm exec prisma generate && pnpm exec next build

FROM base AS runtime
ENV NODE_ENV=production
ENV PORT=8080
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/docs ./docs
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/tsconfig.json ./tsconfig.json
EXPOSE 8080
CMD ["sh", "-c", "node scripts/prepare-db.mjs; exec ./node_modules/.bin/next start -H 0.0.0.0 -p ${PORT:-8080}"]
