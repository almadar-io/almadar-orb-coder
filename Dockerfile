# Orb Coder on the public Orb base (P-073): the base carries orb, @almadar/core and @almadar/std; this image adds Orb Coder's
# .lolo and its prebuilt dist/ (npm run build). The issuer serves the install's own coder-auth.lolo (docker-compose.yml).
ARG BASE=registry.almadar.io/almadar/orb:edge
FROM ${BASE}
COPY --chown=orb package.json /app/node_modules/@almadar/orb-coder/package.json
COPY --chown=orb lolo /app/node_modules/@almadar/orb-coder/lolo
COPY --chown=orb dist /app/dist
RUN mkdir -p /app/workspace /app/data/vectors
ENV PORT=3000
WORKDIR /app
EXPOSE 3000
