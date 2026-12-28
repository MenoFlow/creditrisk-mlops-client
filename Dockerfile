FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock* bunfig.toml ./
RUN bun install
COPY . .
# L'URL de l'API est appelée par le navigateur : elle est injectée au moment du build.
ARG VITE_MLOPS_API_URL=http://localhost:8000
ENV VITE_MLOPS_API_URL=${VITE_MLOPS_API_URL}
RUN bun run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/dist ./dist
COPY serve.mjs package.json ./
EXPOSE 3000
CMD ["node", "serve.mjs"]
