# syntax=docker/dockerfile:1

# Debian rather than Alpine on purpose: @libsql/client ships prebuilt native
# bindings per platform, and the glibc builds are the well-trodden path.
FROM node:24-slim AS deps
WORKDIR /app
# limperiam-auth-client s'installe depuis GitHub (`github:` dans package.json),
# et node:24-slim n'embarque pas git : sans lui, `npm ci` échoue à résoudre la
# dépendance avant même d'atteindre son script `prepare`. Seule cette étape en
# a besoin — l'image finale ne contient que le bundle standalone.
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_URL=file:./data/local.db

# The standalone bundle carries only the dependencies Next traced, so no build
# toolchain reaches the running image.
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# Pour la remontée unique des photos vers limperiam-auth (voir README).
COPY --from=build /app/scripts ./scripts

# The SQLite file lives here; mount a volume on it or the guest list dies with
# the container.
RUN mkdir -p /app/data && chown -R node:node /app/data
VOLUME ["/app/data"]

USER node
EXPOSE 3000

# Une route dédiée, et non `/` : depuis la bascule sur limperiam-auth, `/`
# redirige vers la connexion du SSO, que le contrôle suivait jusqu'à échouer —
# conteneur « unhealthy », donc retiré par Traefik, donc 404 pour tout le monde.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health',{redirect:'manual'}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
