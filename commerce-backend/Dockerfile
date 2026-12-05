FROM node:22.23.4-bookworm-slim
WORKDIR /app
RUN npm install --global bun@1.3.11
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile
COPY . .
EXPOSE 9000
CMD ["bun", "run", "dev"]
