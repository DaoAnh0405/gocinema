# Image chạy GoCinema (Node.js). Database nằm ngoài container (MySQL / TiDB Cloud)
FROM node:20-slim

WORKDIR /app

# cài thư viện trước để Docker cache được lớp này khi chỉ sửa code
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# thư mục lưu ảnh admin tải lên (poster, đồ ăn) phải ghi được bởi user "node"
RUN mkdir -p public/images/posters/uploads public/images/foods/uploads \
 && chown -R node:node public/images/posters/uploads public/images/foods/uploads

# không chạy bằng root
USER node

# NODE_ENV và các biến khác truyền lúc chạy (Render / --env-file), không ghi cứng vào image
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]