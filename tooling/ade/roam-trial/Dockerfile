# Offline once built. Holds no project files, no keys and no model but a scripted one.
FROM node:26
ARG ROAM=1.11.0
ARG CONTINUO=03c8a38b9010d0876681d56b8d273ee114dbac12
RUN apt-get update -qq && apt-get install -y -qq chromium git >/dev/null && rm -rf /var/lib/apt/lists/*
ENV CHROMIUM_BIN=/usr/bin/chromium ADE_HOME=/app/ade
RUN mkdir /app && chown node:node /app
USER node
WORKDIR /app
RUN npm init -y >/dev/null && npm pkg set type=module && npm install --ignore-scripts --no-audit --no-fund @earendil-works/pi-roam@$ROAM typescript@5 @types/node
RUN git clone -q https://github.com/giuseppeg/pi-continuo.git continuo && git -C continuo checkout -q $CONTINUO && rm -rf continuo/.git
COPY --chown=node:node instrument.mjs tsconfig.json ./
RUN node instrument.mjs
