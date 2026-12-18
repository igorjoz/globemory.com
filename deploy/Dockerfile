FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src/domain/journal.ts src/domain/model.ts ./src/domain/
COPY server/*.ts server/tsconfig.json ./server/
RUN npm run build:api && npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/build ./server/build
COPY package.json ./
COPY server/migrations ./server/migrations
COPY public/geo/countries.json ./public/geo/
RUN mkdir /app/terrain /app/photos && chown node:node /app/terrain /app/photos
USER node
CMD ["node", "server/build/server/index.js"]
