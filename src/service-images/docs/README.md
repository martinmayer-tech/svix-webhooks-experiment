# service-images

`service-images` turns each of the six services into one JavaScript file and one container image. See [purpose.md](purpose.md).

## Build the bundles

```sh
npm ci
npm run build
```

Each service gets the folder `src/service-images/dist/{service}/`. Run one with plain Node and its settings:

```sh
cd src/service-images/dist/core-api
CORE_API_KEYS={api-key} PORT=3000 node bin/server.mjs
```

## Build the images

You need Docker, with access to `gcr.io` for the first build.

```sh
npm run images
```

The images take the names `svix-webhooks-experiment/{service}:local`. Set `IMAGE_TAG` for another tag, and `IMAGE_PLATFORM`, such as `linux/amd64`, for another processor.

## Run an image

A container listens on every address, so it needs a certificate and its key (ADR-0047). User 65532 must be able to read both files.

Each image can also make a pair of its own on a shared volume (ADR-0062). Run this command once, then give the service container the same volume and the same two paths:

```sh
docker run --rm --volume task:/run/task \
  --env TLS_CERT_FILE=/run/task/cert.pem --env TLS_KEY_FILE=/run/task/key.pem \
  --entrypoint /nodejs/bin/node svix-webhooks-experiment/core-api:local bin/make-certificate.mjs
```

This command starts `core-api` with a pair from the `tls` folder:

```sh
docker run --rm --read-only --cap-drop ALL --publish 8080:8080 \
  --volume "$PWD/tls:/tls:ro" \
  --env TLS_CERT_FILE=/tls/cert.pem --env TLS_KEY_FILE=/tls/key.pem \
  --env CORE_API_KEYS \
  svix-webhooks-experiment/core-api:local
```

Each setting is in the `interface-contract.md` of its service. Behind a load balancer, also set `TRUSTED_PROXY_ADDRESSES` (ADR-0060).

## Run the tests

- Unit tests: `npm test -w src/service-images`. They need no Docker.
- System tests: `npm run test:system -w src/service-images`. They need Docker on Linux, and they use ports 3850 to 3862. On macOS they skip.
