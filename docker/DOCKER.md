# Docker

## Build the image

From the root of the repository:

```sh
docker build -t mongo-solid -f docker/Dockerfile.local .
```

## Run it

```sh
docker run --rm -p 3000:3000 -e ME_CONFIG_MONGODB_URL=mongodb://<host>:27017 mongo-solid
```

Then open <http://localhost:3000>.

The image sets these defaults, which `-e` overrides:

| Name | Value in the image |
| - | - |
| `NODE_ENV` | `production` |
| `PORT` | `3000` |
| `ME_CONFIG_MONGODB_URL` | `mongodb://mongo-db:27017` |
| `ME_CONFIG_MONGODB_ENABLE_ADMIN` | `true` |

Every other variable is described in [CONFIGURATION.md](../docs/CONFIGURATION.md).

> [!WARNING]
> The image asks for no password. Anyone who can reach the published port has full access to the databases. To ask for one, enable one of the [authentications](../docs/CONFIGURATION.md#authentication), for example with `ME_CONFIG_BASICAUTH_ENABLED=true`, `ME_CONFIG_BASICAUTH_USERNAME` and `ME_CONFIG_BASICAUTH_PASSWORD`, and read [Security](../README.md#security).

Admin access is on by default, so the user of the connection string must be allowed to list the databases. Otherwise set `ME_CONFIG_MONGODB_ENABLE_ADMIN=false` and name a database in the connection string.

## HTTPS

Mount the certificate and its key, then enable [HTTPS](../docs/CONFIGURATION.md#https):

```sh
docker run --rm -p 3000:3000 \
  -v /path/to/certs:/certs:ro \
  -e ME_CONFIG_SITE_SSL_ENABLED=true \
  -e ME_CONFIG_SITE_SSL_CRT_PATH=/certs/cert.pem \
  -e ME_CONFIG_SITE_SSL_KEY_PATH=/certs/key.pem \
  -e ME_CONFIG_MONGODB_URL=mongodb://<host>:27017 \
  mongo-solid
```

## Docker Compose

Both files use the image built above.

### MongoDB and Mongo Solid

```sh
docker compose -f docker/docker-compose.yml up
```

This starts a MongoDB container named `mongo-db` and Mongo Solid connected to it.

### Mongo Solid only

```sh
docker compose -f docker/docker-compose.single.yml up
```

Edit `ME_CONFIG_MONGODB_URL` in `docker/docker-compose.single.yml` to point at your MongoDB server, and add the other variables you need under `environment`.

## Change the port

The port is 3000. To build an image listening on another one:

```sh
docker build -t mongo-solid -f docker/Dockerfile.local --build-arg PORT=8081 .
docker run --rm -p 8081:8081 -e ME_CONFIG_MONGODB_URL=mongodb://<host>:27017 mongo-solid
```

The Compose files publish port 3000: change their `ports` to match.
