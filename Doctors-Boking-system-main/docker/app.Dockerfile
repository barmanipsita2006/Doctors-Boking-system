# MediAI — single Next.js app (UI + API) container
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY prisma ./prisma
COPY packages ./packages
COPY next.config.ts tsconfig.json tailwind.config.mjs postcss.config.mjs vitest.config.ts ./
COPY src ./src
COPY public ./public
COPY tests ./tests
RUN npm ci --no-audit --no-fund \
  && npx prisma generate \
  && npm run build --workspace @mediai/shared-types \
  && npm run build --workspace @mediai/validation

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/packages ./packages
COPY next.config.ts tsconfig.json tailwind.config.mjs postcss.config.mjs ./
COPY public ./public
COPY src ./src
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && npx next start -p 3000"]
