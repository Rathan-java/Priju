# ARM64-compatible Node 20 Alpine base.
# Official node images publish multi-arch manifests, so this Just Works on Ampere A1.
FROM node:20-alpine

WORKDIR /app

# Install deps first for better layer caching
COPY package.json ./
RUN npm install --omit=dev

# Copy source
COPY src ./src

ENV NODE_ENV=production
EXPOSE 4000

CMD ["node", "src/server.js"]
