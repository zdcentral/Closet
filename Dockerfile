# Stage 1: Build minified Tailwind CSS
FROM node:22-slim AS css-builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY tailwind.config.js ./
COPY src ./src
COPY public/index.html public/app.js ./public/
RUN npm run build:css

# Stage 2: Minimal production runtime
FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server.js ./
COPY public/index.html public/app.js public/logo.webp public/favicon.png public/apple-touch-icon.png public/manifest.webmanifest public/sw.js public/icon-192.png public/icon-512.png ./public/
COPY --from=css-builder /app/public/styles.css ./public/styles.css

RUN mkdir -p /app/data/uploads && chown -R node:node /app

USER node

EXPOSE 3000
CMD ["node", "server.js"]
