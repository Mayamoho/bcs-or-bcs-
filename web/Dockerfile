# Build stage: installs all packages and builds the site.
FROM node:26-alpine AS build
WORKDIR /src
# Packages first: this layer is reused until the lock file changes.
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# DOCKER=1 collects only the files that the server needs. API_URL is fixed at build time.
ARG API_URL=http://api:8000
ENV DOCKER=1 API_URL=$API_URL NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Final stage: the server and its files.
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY --from=build /src/.next/standalone ./
COPY --from=build /src/.next/static ./.next/static
COPY --from=build /src/public ./public
# Not root: a break-in could not change the system.
USER node
EXPOSE 3000
CMD ["node", "server.js"]
