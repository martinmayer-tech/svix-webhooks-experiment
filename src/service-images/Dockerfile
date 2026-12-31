# One image for each service (ADR-0059). The build context is dist/{service}, which `npm run build` makes.
# The base has Node 22 and no shell, and it runs as user 65532. Renew the digest for security fixes.
FROM gcr.io/distroless/nodejs22-debian12:nonroot@sha256:13593b7570658e8477de39e2f4a1dd25db2f836d68a0ba771251572d23bb4f8e
WORKDIR /app
# User 65532 reads the files, whatever modes the builder gave them.
COPY --chmod=0755 . .
# The containers of one task share this folder for the certificate (ADR-0062). A volume takes the owner from here.
COPY --chown=65532:65532 --chmod=0700 task /run/task
VOLUME /run/task
# The service listens beyond loopback, so it needs TLS_CERT_FILE and TLS_KEY_FILE to start (ADR-0047).
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s CMD ["/nodejs/bin/node", "bin/health-check.mjs"]
CMD ["--enable-source-maps", "bin/server.mjs"]
