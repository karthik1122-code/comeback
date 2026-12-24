FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY *.mjs ./
COPY public ./public
COPY scripts ./scripts
ENV NODE_ENV=production
EXPOSE 4173
CMD ["node", "server.mjs"]
