FROM node:20-alpine

WORKDIR /app

# Copy dependency manifests first (leverages Docker layer caching)
COPY package.json package-lock.json ./

# Install dependencies
RUN npm ci

# Copy the rest of the frontend source
COPY . .

EXPOSE 3000

# Start Vite dev server (matches npm run dev script: vite --port=3000 --host=0.0.0.0)
CMD ["npm", "run", "dev"]
