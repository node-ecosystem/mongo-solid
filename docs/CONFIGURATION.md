# Configuration

Mongo Solid is configured with environment variables, read once when the server starts by [config.default.ts](../config.default.ts). Changing a variable requires a restart.

Where the variables come from depends on how the application is started:

| Started with | Variables read from |
| - | - |
| `mongo-solid`, from npm or as `yarn node bin/mongo-solid.mjs` | The environment. The `--url`, `--admin` and `--port` options take precedence over `ME_CONFIG_MONGODB_URL`, `ME_CONFIG_MONGODB_ENABLE_ADMIN` and `PORT`. |
| `yarn dev` | The environment, and the `ME_CONFIG_*` variables of `.env`. Other variables of `.env` are not loaded. |
| `yarn preview` | The environment, and every variable of `.env`. The file must exist. |
| Docker | The `ENV` of the image, overridden with `-e` or the `environment` of Compose. See [DOCKER.md](../docker/DOCKER.md). |

Booleans are `true` or `false`, in any case. Any other value counts as `false`.

## Connection

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_MONGODB_URL` | | MongoDB [connection string](https://www.mongodb.com/docs/manual/reference/connection-string/). Required. Without admin access only the database named in it is opened, so it must name one. |
| `ME_CONFIG_MONGODB_ENABLE_ADMIN` | `false` | List every database of the server, and show server, database and collection statistics. The user needs the rights to list databases and read the server status. |
| `ME_CONFIG_MONGODB_ALLOW_DISK_USE` | `false` | Let queries and aggregations use temporary files, lifting the [memory limit](https://www.mongodb.com/docs/manual/core/aggregation-pipeline-limits/#memory-restrictions) of sorts and pipeline stages. |
| `ME_CONFIG_MONGODB_AWS_DOCUMENTDB` | `false` | Avoid what Amazon DocumentDB does not support: disk use on `find`, and collection statistics. |
| `VCAP_SERVICES` | | When set, the connection is read from the credentials of the `mongodb-2.4` service in this Cloud Foundry variable, and `ME_CONFIG_MONGODB_URL` is ignored. |

### TLS

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_MONGODB_SSL` | `false` | Connect with TLS. |
| `ME_CONFIG_MONGODB_TLS_ALLOW_CERTS` | `true` | Accept a server certificate that cannot be validated. Set it to `false` to require a valid certificate. |
| `ME_CONFIG_MONGODB_TLS_CA_FILE` | | Path of the certificate authority file (`.pem`). |
| `ME_CONFIG_MONGODB_TLS_CERT_KEY_FILE` | | Path of the client certificate and key file (`.pem`). |
| `ME_CONFIG_MONGODB_TLS_CERT_KEY_FILE_PASSWORD` | | Password of the client key. |
| `ME_CONFIG_MONGODB_TLS_CRL_FILE` | | Path of the certificate revocation list (`.pem`). |

TLS can also be set in the connection string itself.

## Restrictions

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_OPTIONS_READONLY` | `false` | Refuse every change: creating, updating, importing, renaming, indexing, compacting and deleting. The server answers 403 and the interface hides the controls. |
| `ME_CONFIG_OPTIONS_NO_DELETE` | `false` | Refuse deletions of documents, indexes, collections and databases. The server answers 403 and the interface hides the controls. |
| `ME_CONFIG_OPTIONS_NO_EXPORT` | `false` | Hide the export buttons. The export API itself stays available. |

## Password

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_AUTH_COOKIE_ENABLED` | `false` | Ask for a password before showing anything. Only applied when `NODE_ENV` is `production`. |
| `ME_CONFIG_AUTH_COOKIE_PASSWORD` | `mongo-solid-password` | The password. The default is public: set your own. |
| `ME_CONFIG_AUTH_COOKIE_KEY` | `mongo-solid-key` | Name of the cookie that keeps the login. |

Each of the three also has a `_FILE` form, for example `ME_CONFIG_AUTH_COOKIE_PASSWORD_FILE`: the path of a file whose first line is the value. It takes precedence and suits Docker secrets.

The login cookie is `Secure`, so the password only works over HTTPS or on `localhost`. See [Security](../README.md#security) for what the password does and does not protect.

## Server

| Name | Default | Description |
| - | - | - |
| `NODE_ENV` | | `production` turns on the password, when enabled, and permissive CORS headers. The `mongo-solid` command sets it to `production` unless it is already set; `yarn preview` and the Docker image set it themselves. |
| `PORT` | `3000` | Port of the server started by the `mongo-solid` command, unless `--port` is given. The development server always uses 3000. |
| `ENTRY_NODE` | | `true` compresses the responses of the server started by the `mongo-solid` command. |

## Several connections

The server can hold several connections at once: `mongodb` in [config.default.ts](../config.default.ts) may be a list of connections instead of a single one, each with an optional `connectionName`. Databases are then listed as `<connectionName>_<database>`.

No environment variable declares such a list, so this requires editing `config.default.ts` and running a build of the sources: the npm package cannot be configured this way.

## Accepted but ignored

These variables come from mongo-express. They are still read into the configuration, but nothing uses them: the features behind them are [not ported yet](../README.md#not-ported-yet).

- `ME_CONFIG_BASICAUTH_ENABLED`, `ME_CONFIG_BASICAUTH_USERNAME`, `ME_CONFIG_BASICAUTH_PASSWORD`
- `ME_CONFIG_OIDCAUTH_ENABLED`, `ME_CONFIG_OIDCAUTH_ISSUER`, `ME_CONFIG_OIDCAUTH_BASEURL`, `ME_CONFIG_OIDCAUTH_CLIENTID`, `ME_CONFIG_OIDCAUTH_CLIENTSECRET`, `ME_CONFIG_OIDCAUTH_SECRET`
- `ME_CONFIG_SITE_BASEURL`, `ME_CONFIG_SITE_COOKIESECRET`, `ME_CONFIG_SITE_SESSIONSECRET`, `ME_CONFIG_REQUEST_SIZE`
- `ME_CONFIG_SITE_SSL_ENABLED`, `ME_CONFIG_SITE_SSL_CRT_PATH`, `ME_CONFIG_SITE_SSL_KEY_PATH`
- `ME_CONFIG_SITE_GRIDFS_ENABLED`, `ME_CONFIG_HEALTH_CHECK_PATH`, `VCAP_APP_HOST`
- `ME_CONFIG_OPTIONS_EDITORTHEME`, `ME_CONFIG_OPTIONS_PERSIST_EDIT_MODE`, `ME_CONFIG_OPTIONS_COLLAPSIBLE_JSON`, `ME_CONFIG_OPTIONS_CONFIRM_DELETE`, `ME_CONFIG_OPTIONS_FULLWIDTH_LAYOUT`
