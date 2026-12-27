# The whole site in one image: the built website and the server. For the live site, give it the settings of .env.example.
# To try it on your own computer: docker compose up --build, see compose.yaml.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --no-audit --no-fund
COPY client client
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
# Chrome makes the PDF of a case. A container does not let it build its own sandbox, so the container is the sandbox: it runs as a user without rights.
RUN apt-get update && apt-get install -y --no-install-recommends chromium && rm -rf /var/lib/apt/lists/* \
  && printf '#!/bin/sh\nexec /usr/bin/chromium --no-sandbox "$@"\n' > /usr/local/bin/chrome-for-pdf && chmod 755 /usr/local/bin/chrome-for-pdf
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace=server --no-audit --no-fund && npm cache clean --force
COPY server/src server/src
COPY server/scripts server/scripts
# The PDF and the emails use the same words as the website.
COPY client/src/i18n/en.json client/src/i18n/en.json
COPY --from=build /app/client/dist client/dist
# npm run deploy asks the live site for this file, to know which version answers.
ARG VERSION=local
RUN echo "$VERSION" > client/dist/version.txt && mkdir .local && chown node:node .local
ENV NODE_ENV=production CHROME_PATH=/usr/local/bin/chrome-for-pdf
USER node
EXPOSE 5173
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s CMD ["node", "-e", "fetch(`http://localhost:${process.env.PORT || 5173}/api/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server/src/index.js"]
