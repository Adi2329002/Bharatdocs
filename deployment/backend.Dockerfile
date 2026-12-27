# Build context: backend/
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# Open spelling dictionaries from LibreOffice, at a fixed version. Each has its own licence, described in that repository.
FROM alpine AS dictionaries
ARG VERSION=79195b017e6d70151337856c59e7d13d311d6630
WORKDIR /dictionaries
RUN apk add --no-cache curl && \
    for path in en/en_GB hi_IN/hi_IN bn_BD/bn_BD gu_IN/gu_IN mr_IN/mr_IN ne_NP/ne_NP as_IN/as_IN sa_IN/sa_IN si_LK/si_LK ta_IN/ta_IN te_IN/te_IN kn_IN/kn_IN; do \
      echo "https://raw.githubusercontent.com/LibreOffice/dictionaries/$VERSION/$path.{aff,dic}"; \
    done | xargs curl -fsS --parallel --parallel-max 6 --retry 5 --retry-all-errors --connect-timeout 15 --remote-name-all && \
    test "$(ls | wc -l)" = 24 && \
    sed -i -e '1s/^\xEF\xBB\xBF//' -e 's/\r$//' ta_IN.*

FROM node:22-alpine
RUN apk add --no-cache hunspell
WORKDIR /app
COPY --from=dictionaries /dictionaries /usr/share/hunspell
ENV NODE_ENV=production
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/drizzle ./drizzle
USER node
EXPOSE 4000 4001
CMD ["node", "dist/index.js"]
