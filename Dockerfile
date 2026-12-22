FROM node:24-alpine AS build
WORKDIR /ui
COPY ui/package.json ui/package-lock.json ./
# optional, the default registry is used when empty
ARG NPM_REGISTRY
RUN npm ci --no-audit --no-fund ${NPM_REGISTRY:+--registry=$NPM_REGISTRY}
COPY ui/ ./
RUN npm run build

# Copies the app to the public folder of PocketBase, which has to be mounted at
# /public.
FROM alpine:3.22
COPY --from=build /ui/dist /dist
COPY deploy.sh /deploy.sh
CMD ["sh", "/deploy.sh"]
