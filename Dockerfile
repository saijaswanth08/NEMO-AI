FROM node:24-bookworm-slim
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev && mkdir -p /data && chown node:node /data
COPY backend/src ./src
COPY mobile/src/finance.ts /app/mobile/src/finance.ts
COPY mobile/src/spokenAmount.ts /app/mobile/src/spokenAmount.ts
COPY mobile/assets/nemo1.png /app/mobile/assets/nemo1.png
ENV NODE_ENV=production DB_PATH=/data/nemo.sqlite PORT=3000
USER node
EXPOSE 3000
CMD ["npm","start"]
