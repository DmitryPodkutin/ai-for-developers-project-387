# Сборка фронтенда
FROM node:26-alpine AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Сборка бекенда
FROM node:26-alpine AS backend-build
WORKDIR /build
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# Прод-зависимости бекенда
FROM node:26-alpine AS backend-deps
WORKDIR /deps
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

# Рантайм
FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=backend-deps /deps/node_modules ./backend/node_modules
COPY --from=backend-build /build/dist ./backend/dist
COPY backend/package.json ./backend/package.json
COPY --from=frontend-build /build/dist ./frontend/dist

ENV PORT=3000
EXPOSE 3000
CMD ["node", "backend/dist/server.js"]
