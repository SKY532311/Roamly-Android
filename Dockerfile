FROM node:24-bookworm-slim
WORKDIR /app
COPY server.mjs .
COPY assets/ ./assets/
RUN mkdir /data && chown node:node /data
USER node
ENV DB_PATH=/data/roamly.db PORT=8080
EXPOSE 8080
CMD ["node","server.mjs"]
