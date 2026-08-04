FROM node:22-bookworm-slim AS build

WORKDIR /workspace
COPY package.json package-lock.json ./
RUN npm ci
COPY . .

# An empty value makes browser requests relative to the deployed origin.
ARG NEXT_PUBLIC_MLOMICS_API=""
ENV NEXT_PUBLIC_MLOMICS_API=$NEXT_PUBLIC_MLOMICS_API
ENV WRANGLER_LOG_PATH=.wrangler/wrangler.log
RUN npm run build

FROM node:22-bookworm-slim

WORKDIR /workspace
COPY --from=build /workspace/package.json /workspace/package-lock.json ./
# vinext's production server is supplied by the development toolchain.
RUN npm ci
COPY --from=build /workspace/dist ./dist

EXPOSE 3000
CMD ["npm", "run", "start", "--", "--host", "0.0.0.0", "--port", "3000"]
