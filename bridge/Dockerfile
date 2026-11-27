FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund
COPY src ./src
COPY console ./console
COPY spanlift.yaml ./spanlift.yaml
USER node
EXPOSE 4318 7070
CMD ["node", "src/server.js"]
