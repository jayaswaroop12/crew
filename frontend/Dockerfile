# Step 1: build the website. This part is thrown away afterwards.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Empty: the website and the API have the same address here, because nginx stands in front of both
ENV VITE_API_URL=""
RUN npm run build && node security-headers.ts > security-headers.conf

# Step 2: nginx, a small web server, without administrator rights
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --start-interval=1s \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
