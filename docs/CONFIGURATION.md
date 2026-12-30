# Configuration

Mongo Solid is configured with environment variables, read once when the server starts by [config.default.ts](../config.default.ts). Changing a variable requires a restart. Mounted in an application, it also takes a [configuration](#middleware).

Where the variables come from depends on how the application is started:

| Started with | Variables read from |
| - | - |
| `mongo-solid`, from npm or as `yarn node bin/mongo-solid.mjs` | The environment. The `--url`, `--admin` and `--port` options take precedence over `ME_CONFIG_MONGODB_URL`, `ME_CONFIG_MONGODB_ENABLE_ADMIN` and `PORT`. |
| The middleware | The environment of the application it is mounted in. The [configuration](#middleware) it is given takes precedence. |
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
| `ME_CONFIG_SITE_BASEURL` | `/` | Path the application is served under, for example `/mongo-solid`, when a reverse proxy forwards that path to it. Every page, API call and file is then below it, and the login cookie is kept to it. The slashes at its ends are optional. The development server always serves from the root. |

## Middleware

The default export of the package sets the application up to be mounted in another one, as shown in the [README](../README.md#mounting-in-an-application). It takes a configuration, laid over the one read from the environment: what it leaves out keeps the value of its variable.

| Option | In place of | Description |
| - | - | - |
| `site.baseUrl` | `ME_CONFIG_SITE_BASEURL` | The path the application is mounted at. It has to be the same path. |
| `mongodb.connectionString` | `ME_CONFIG_MONGODB_URL` | MongoDB connection string. |
| `mongodb.admin` | `ME_CONFIG_MONGODB_ENABLE_ADMIN` | List every database and show statistics. |
| `mongodb.allowDiskUse` | `ME_CONFIG_MONGODB_ALLOW_DISK_USE` | Let queries and aggregations use temporary files. |
| `mongodb.awsDocumentDb` | `ME_CONFIG_MONGODB_AWS_DOCUMENTDB` | Avoid what Amazon DocumentDB does not support. |
| `mongodb.connectionOptions` | The [TLS](#tls) variables | [Options of the MongoDB driver](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/), added to the default ones. |
| `options.readOnly` | `ME_CONFIG_OPTIONS_READONLY` | Refuse every change. |
| `options.noDelete` | `ME_CONFIG_OPTIONS_NO_DELETE` | Refuse deletions. |
| `options.noExport` | `ME_CONFIG_OPTIONS_NO_EXPORT` | Hide the export buttons. |
| `options.auth.enabled` | `ME_CONFIG_AUTH_COOKIE_ENABLED` | Ask for a password. |
| `options.auth.authCookiePassword` | `ME_CONFIG_AUTH_COOKIE_PASSWORD` | The password. |
| `options.auth.authCookieKey` | `ME_CONFIG_AUTH_COOKIE_KEY` | Name of the cookie that keeps the login. |

`mongodb` can also be a list of connections: see [Several connections](#several-connections).

Before mounting it:

- **It is set up once per process.** The server is a module with a single configuration, so a second call is refused.
- **It does not change `NODE_ENV`.** The password is asked, and the CORS headers are sent, only when the application it is mounted in runs with `NODE_ENV=production`.
- **It has no authentication of its own besides the password.** Put the one of the application in front of the path.
- **A body parser may run before it.** What `express.json()` has already read is handed over. Uploads are read by the middleware itself: a parser of `multipart/form-data` ahead of it breaks the imports.
- **It answers everything below its path**, with its own page for what it does not know. Mounted without a path, with `app.use(middleware)`, it lets through the requests outside of `site.baseUrl`.

## Several connections

The server can hold several connections at once: `mongodb` may be a list of connections instead of a single one, each with an optional `connectionName`. Databases are then listed as `<connectionName>_<database>`.

The [middleware](#middleware) takes such a list. Each connection is used as given, without the values of the environment:

```js
await mongoSolid({
  mongodb: [
    { connectionName: 'local', connectionString: 'mongodb://localhost:27017', admin: true },
    { connectionName: 'staging', connectionString: 'mongodb://staging.example.com:27017/shop' }
  ]
})
```

No environment variable declares a list, so the `mongo-solid` command only gets one by editing `mongodb` in [config.default.ts](../config.default.ts) and running a build of the sources.

## Accepted but ignored

These variables come from mongo-express. They are still read into the configuration, but nothing uses them: the features behind them are [not ported yet](../README.md#not-ported-yet).

- `ME_CONFIG_BASICAUTH_ENABLED`, `ME_CONFIG_BASICAUTH_USERNAME`, `ME_CONFIG_BASICAUTH_PASSWORD`
- `ME_CONFIG_OIDCAUTH_ENABLED`, `ME_CONFIG_OIDCAUTH_ISSUER`, `ME_CONFIG_OIDCAUTH_BASEURL`, `ME_CONFIG_OIDCAUTH_CLIENTID`, `ME_CONFIG_OIDCAUTH_CLIENTSECRET`, `ME_CONFIG_OIDCAUTH_SECRET`
- `ME_CONFIG_SITE_COOKIESECRET`, `ME_CONFIG_SITE_SESSIONSECRET`, `ME_CONFIG_REQUEST_SIZE`
- `ME_CONFIG_SITE_SSL_ENABLED`, `ME_CONFIG_SITE_SSL_CRT_PATH`, `ME_CONFIG_SITE_SSL_KEY_PATH`
- `ME_CONFIG_SITE_GRIDFS_ENABLED`, `ME_CONFIG_HEALTH_CHECK_PATH`, `VCAP_APP_HOST`
- `ME_CONFIG_OPTIONS_EDITORTHEME`, `ME_CONFIG_OPTIONS_PERSIST_EDIT_MODE`, `ME_CONFIG_OPTIONS_COLLAPSIBLE_JSON`, `ME_CONFIG_OPTIONS_CONFIRM_DELETE`, `ME_CONFIG_OPTIONS_FULLWIDTH_LAYOUT`
