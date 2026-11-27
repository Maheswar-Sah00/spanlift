FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY otel.mjs server.mjs catalog.json ./
COPY public ./public
ENV PORT=7080 NODE_ENV=production
EXPOSE 7080
CMD ["node", "--import", "./otel.mjs", "server.mjs"]
