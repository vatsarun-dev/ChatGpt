FROM node:22-alpine as Frontend-builder

WORKDIR /app
COPY  ./client/package*.json ./
RUN npm install
COPY ./client/ ./
RUN npm run build

FROM node:22-alpine as Backend-builder
WORKDIR /app
COPY ./server/package*.json ./
RUN npm install 
COPY ./server/ ./
RUN npm run build


FROM node:22-alpine
WORKDIR /app
COPY ./server/package*.json ./
RUN npm install
COPY --from=Backend-builder /app/dist ./
COPY --from=Frontend-builder /app/dist ./public ./
EXPOSE 5050
CMD ["node", "server.js"]