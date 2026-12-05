FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
# The original installer-only temporary-directory adapter is a local dev dependency.
COPY scripts/packaging-temp ./scripts/packaging-temp
RUN ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production PORT=3001 AGENTDESK_DATA_DIR=/app/data
WORKDIR /app
# Runtime currently executes TypeScript and uses the bundled headless browser.
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/shared ./shared
COPY --from=build --chown=node:node /app/config ./config
COPY --from=build --chown=node:node /app/src/assets/browser-playground.html ./src/assets/browser-playground.html
COPY --from=build --chown=node:node /app/src/tokens.css ./src/tokens.css
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/docs/LOCAL-RUN.md ./docs/LOCAL-RUN.md
COPY --from=build --chown=node:node /app/PROGRESS.md ./PROGRESS.md
RUN mkdir -p /app/data && chown node:node /app/data
USER node
VOLUME /app/data
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3001/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","--import","tsx","server/index.ts","--production"]
