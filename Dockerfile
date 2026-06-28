# api_bun (Elysia + Drizzle). Bun runs TS directly. All deps installed so
# drizzle-kit is available for migrations (the compose runs `db:migrate` before
# starting the server).
FROM oven/bun:1.3.14-slim
WORKDIR /app
COPY package.json bun.lock ./
# --ignore-scripts: skip the repo's `prepare` (git hooks) script; the image has no git.
RUN bun install --frozen-lockfile --ignore-scripts
COPY . .
EXPOSE 3001
CMD ["bun", "src/index.ts"]
