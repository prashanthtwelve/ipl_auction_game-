# Auction Night: container for Google Cloud Run (also works on any Docker host).
FROM node:22-slim
WORKDIR /app

# Install dependencies first so this layer is cached between builds.
COPY package.json package-lock.json ./
RUN npm ci

# Copy the project and build the client.
COPY . .
RUN npm run build

# Cloud Run sets PORT (8080). The server reads it and listens on 0.0.0.0.
ENV NODE_ENV=production
EXPOSE 8080
CMD ["npm", "start"]
