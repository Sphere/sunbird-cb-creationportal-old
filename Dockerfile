# ── Stage 1: builder — install deps, build the Angular app, prep the server ──
# Node 22: with no lockfile, a videojs plugin resolves video.js 8.x, whose install needs Node >= 22.13
# (see 80a2ee63). The runtime stage below only serves the built files, so it stays on 20-slim.
FROM node:22 AS builder

# Build argument for cache busting / layer cache reuse
ARG BUILDKIT_INLINE_CACHE=1

WORKDIR /app

# Dependencies first, in their own layer: Docker reuses it while package.json is
# unchanged, so a code-only change skips the install (most of the build time) and
# adds no new node_modules layer to the host's build cache.
# (`yarn add moment` / `yarn add vis-util` used to follow: moment is already a
# dependency and vis-util comes with vis-network, so both only re-ran the install.)
COPY package.json ./
RUN yarn install --non-interactive --network-timeout 600000

# Source, then the production build (dist/www/en). npm's postbuild already writes
# the gzip and brotli copies that server.js serves (br first, then gz); the
# separate brotli pass that followed did the same work a second time.
COPY . .
RUN npm run build

# Express static client-assets (the CI pipeline injects assets/CBP/client-assets
# into the build context) + the server's own production deps (from dist/package.json).
WORKDIR /app/dist
COPY assets/CBP/client-assets/dist www/en/assets
RUN npm install --production

# ── Stage 2: runtime — slim image with only the built site + Express server ──
# Drops the full node toolchain, root node_modules, .git, source and build cache
# that bloated the single-stage image to ~3.5 GB (and made cold image pulls slow
# enough to trip the Helm --atomic deploy timeout). Same Debian base family as the
# builder, so any installed node_modules stay binary-compatible.
FROM node:20-slim AS runtime

WORKDIR /app/dist

# Built site (www/en + brotli), server.js/index.js/package.json, and the server's
# node_modules — everything needed to run, nothing from the build toolchain.
COPY --from=builder /app/dist ./

EXPOSE 3024

CMD [ "npm", "run", "serve:prod" ]
