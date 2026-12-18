FROM node:24-bookworm-slim
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY database/schema.sql ../database/schema.sql
USER node
CMD ["sh","-c","npm run migrate && exec node src/index.js"]
