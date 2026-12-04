# Uygulamayı Cloudflare yerine kendi sunucunuzda çalıştırır: Worker, wrangler'ın yerel çalışma ortamında
# (workerd + miniflare) koşar, D1 yerine /data altındaki SQLite dosyası kullanılır.
FROM node:22-bookworm-slim
# workerd açılırken sistem CA sertifikalarını ister.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV WRANGLER_SEND_METRICS=false CI=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && chmod +x deploy/start.sh && chown -R node:node /app
# node kullanıcısı (uid 1000) sunucudaki sahiple aynı; ./veri bağlamasına yazabilsin.
USER node
EXPOSE 8787
CMD ["deploy/start.sh"]
