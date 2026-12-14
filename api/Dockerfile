FROM node:24.19.0-alpine3.24
WORKDIR /app

RUN apk add --no-cache python3 make g++

COPY package.json yarn.lock ./
RUN yarn

COPY src ./src
COPY tsconfig.json eslint.config.mjs ./

EXPOSE 3000
CMD ["yarn", "dev"]