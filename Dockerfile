# The release: the API, which also hands out the web app (one address).
#   docker build -t consilium .
FROM node:24-slim AS build
WORKDIR /repo
ENV NX_DAEMON=false CI=1
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm nx run web:build:production && NODE_ENV=production pnpm nx run api:build:production
# The build lists the packages the API imports, with versions from the lockfile.
# (Not api:prune: it replaces that list with the short apps/api/package.json.)
RUN cd dist/apps/api && pnpm install --prod --frozen-lockfile

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production WEB_DIST=/app/web
COPY --from=build /repo/dist/apps/api ./
COPY --from=build /repo/dist/apps/web/browser ./web
USER node
EXPOSE 3100
CMD ["sh", "start.sh"]
