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

### Hiding databases

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_MONGODB_WHITELIST` | | The only databases to show, separated by commas. Every database when empty. |
| `ME_CONFIG_MONGODB_BLACKLIST` | | Databases to hide, separated by commas. It also applies to those of the whitelist. |

```sh
ME_CONFIG_MONGODB_BLACKLIST=admin,config,local
```

- Names are matched exactly, case included.
- A hidden database is not listed, and the server refuses to open, create or delete it, as well as the aggregation stages which name it, such as `$out` and `$merge`.
- They also apply without admin access, to the database of the connection string.
- This is not access control: the connection keeps its rights. To keep data private, restrict the [roles](https://www.mongodb.com/docs/manual/core/authorization/) of the MongoDB user.
- Each variable also has a `_FILE` form, such as `ME_CONFIG_MONGODB_BLACKLIST_FILE`.

### OAuth

Mongo Solid can log in to MongoDB with an OAuth 2.0 access token instead of a password, through the [`MONGODB-OIDC`](https://www.mongodb.com/docs/manual/core/oidc/security-oidc/) mechanism. This needs MongoDB Atlas or Enterprise, 7.0 or later, set up to trust your authorization server (Keycloak, Okta, Auth0, Microsoft Entra ID...). The token is asked for with the client credentials grant.

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_MONGODB_OAUTH_ISSUER` | | URL of the authorization server, which serves its discovery document below `/.well-known/`. |
| `ME_CONFIG_MONGODB_OAUTH_CLIENTID` | | Client ID. |
| `ME_CONFIG_MONGODB_OAUTH_CLIENTSECRET` | | Client secret. |
| `ME_CONFIG_MONGODB_OAUTH_SCOPE` | | Scopes to ask for, separated by spaces. |
| `ME_CONFIG_MONGODB_OAUTH_AUDIENCE` | | `audience` to send, for the servers which need it, such as Auth0. |

```sh
ME_CONFIG_MONGODB_URL=mongodb+srv://cluster0.example.mongodb.net/shop
ME_CONFIG_MONGODB_SSL=true
ME_CONFIG_MONGODB_OAUTH_ISSUER=https://login.example.com/realms/main
ME_CONFIG_MONGODB_OAUTH_CLIENTID=mongo-solid
ME_CONFIG_MONGODB_OAUTH_CLIENTSECRET=...
```

- Setting the issuer, the client ID or the client secret enables it. The three are then required.
- The connection string must hold **no username or password**, and no `authSource` other than `$external`.
- Use TLS (`ME_CONFIG_MONGODB_SSL=true`): the token gives access to the database.
- The access token must be a JWT with the issuer and the audience that MongoDB expects.
- Every visitor reaches the database as this client, with its rights. It is separate from the [authentication](#authentication) of the visitors: enable that too.
- Each variable also has a `_FILE` form, such as `ME_CONFIG_MONGODB_OAUTH_CLIENTSECRET_FILE`.
- It needs `openid-client`, as [OpenID Connect](#openid-connect) does.
- With the identity of an Azure, Google Cloud or Kubernetes workload, leave these variables unset: the driver gets the token itself, with `authMechanism=MONGODB-OIDC&authMechanismProperties=ENVIRONMENT:...` in the connection string.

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

## Display

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_OPTIONS_DOCUMENTS_PER_PAGE` | `10` | How many documents or GridFS files to show per page. Must be a positive integer; any other value falls back to `10`. |

## GridFS

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_SITE_GRIDFS_ENABLED` | `false` | List the [GridFS buckets](USAGE.md#gridfs) on the page of their database, to list, upload, download and delete their files. |

## Restrictions

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_OPTIONS_READONLY` | `false` | Refuse every change: creating, updating, importing, uploading, renaming, indexing, compacting and deleting, as well as the `$out` and `$merge` stages of aggregations. The server answers 403 and the interface hides the controls. |
| `ME_CONFIG_OPTIONS_NO_DELETE` | `false` | Refuse deletions of documents, indexes, collections, databases and GridFS files, as well as the `$out` aggregation stage, which replaces a collection. The server answers 403 and the interface hides the controls. |
| `ME_CONFIG_OPTIONS_NO_EXPORT` | `false` | Hide the export buttons. The export API itself stays available, and GridFS files can still be downloaded. |

## Authentication

Ways to keep visitors out. Each one that is enabled has to be passed. The static files of the interface, which hold no data, and the [health check](#health-check) stay public.

Basic, sign-in form and OpenID Connect authentication cover every page and API call, whatever `NODE_ENV` is, and refuse forms posted by other sites. The [password](#password) only applies in production.

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_AUTH_STRATEGY` | | `basic`, `form` or `oidc`, to enable [Basic authentication](#basic-authentication), the [sign-in form](#sign-in-form) or [OpenID Connect](#openid-connect). `form` takes the place of Basic authentication, and cannot be combined with OpenID Connect. Left unset, the `..._ENABLED` variables decide. **Nothing is let in with any other value.** |

Each variable of this section also has a `_FILE` form, for example `ME_CONFIG_BASICAUTH_PASSWORD_FILE`: the path of a file whose first line is the value. It takes precedence and suits Docker secrets.

### Basic authentication

The browser asks for a username and a password, and sends them with every request: serve the application over HTTPS.

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_BASICAUTH_ENABLED` | `false` | Ask for the username and the password. `ME_CONFIG_BASICAUTH`, their former name in mongo-express, works too. |
| `ME_CONFIG_BASICAUTH_USERNAME` | `admin` | The username. |
| `ME_CONFIG_BASICAUTH_PASSWORD` | `pass` | The password. The default is public: set your own. |

### Sign-in form

With `ME_CONFIG_AUTH_STRATEGY=form`, a page asks for the username and the password, which password managers can save and fill. They are the ones of [Basic authentication](#basic-authentication), `ME_CONFIG_BASICAUTH_USERNAME` and `ME_CONFIG_BASICAUTH_PASSWORD`: set your own.

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_SITE_SESSIONSECRET` | random | A random string of your own, which signs the session cookie. Without it, a restart signs everyone out, and several instances do not accept the sign-ins of each other: set it on a serverless host such as Vercel. |

- The page is at `login`, below the [base URL](#server). **Sign out**, in the navigation bar, goes to `logout`.
- A sign-in lasts 24 hours. The session is kept in the cookie, not on the server: signing out removes it from the browser, and changing the username, the password or the secret signs everyone out.
- After 10 failed attempts, an address is refused for 15 minutes. Behind a reverse proxy, every visitor has the address of the proxy and shares that limit, as they do when the middleware is given requests through its `fetch` handler. Each instance counts on its own.
- Serve it over HTTPS: the password is sent as typed.

### OpenID Connect

Visitors sign in with a provider such as Keycloak, Auth0, Okta, Google or Microsoft Entra ID, with the authorization code flow and PKCE. At the provider, create a confidential client and register `<ME_CONFIG_OIDCAUTH_BASEURL>/callback` as its redirect URI.

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_OIDCAUTH_ENABLED` | `false` | Sign the visitors in with the provider. |
| `ME_CONFIG_OIDCAUTH_ISSUER` | | URL of the provider, which serves its discovery document below `/.well-known/`. |
| `ME_CONFIG_OIDCAUTH_BASEURL` | | Full public URL of the application, the [base URL](#server) included: `https://example.com/mongo-solid`. |
| `ME_CONFIG_OIDCAUTH_CLIENTID` | | Client ID. |
| `ME_CONFIG_OIDCAUTH_CLIENTSECRET` | | Client secret. |
| `ME_CONFIG_OIDCAUTH_SECRET` | | A random string of your own, at least 8 characters long, which signs the session cookie. |
| `ME_CONFIG_OIDCAUTH_AUTHORIZATION_PARAMS_SCOPE` | `openid profile email` | Scopes to ask for, separated by spaces. |
| `ME_CONFIG_OIDCAUTH_ACRVALUES` | | `acr_values` to send to the provider, to require a level of authentication. |

- It needs `openid-client`, an optional dependency of the package. It is installed by default; after an installation which left optional dependencies out, such as `npm install --omit=optional`, add it with `npm install openid-client`.
- **Nothing is let in while a required setting or that package is missing**: the `mongo-solid` command and the middleware refuse to start and name it.
- **Every account the provider accepts for the client gets in.** Restrict them at the provider.
- A sign-in lasts 24 hours, then the visitor is sent to the provider again. The session is kept in the cookie, not on the server, so changing `ME_CONFIG_OIDCAUTH_SECRET` signs everyone out.
- **Sign out**, in the navigation bar, ends the session of Mongo Solid and then the one of the provider. Register `ME_CONFIG_OIDCAUTH_BASEURL` as a post-logout redirect URI if the provider asks for it.
- Open the application at `ME_CONFIG_OIDCAUTH_BASEURL`: a sign-in started from another host name fails, as its cookie is not sent to the callback.

### Password

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_AUTH_COOKIE_ENABLED` | `false` | Ask for a password before showing anything. Only applied when `NODE_ENV` is `production`. |
| `ME_CONFIG_AUTH_COOKIE_PASSWORD` | `mongo-solid-password` | The password. The default is public: set your own. |
| `ME_CONFIG_AUTH_COOKIE_KEY` | `mongo-solid-key` | Name of the cookie that keeps the login. |

The login cookie is `Secure`, so the password only works over HTTPS or on `localhost`. See [Security](../README.md#security) for what the password does and does not protect.

## Server

| Name | Default | Description |
| - | - | - |
| `NODE_ENV` | | `production` turns on the password, when enabled, and permissive CORS headers. The `mongo-solid` command sets it to `production` unless it is already set; `yarn preview` and the Docker image set it themselves. |
| `PORT` | `3000` | Port of the server started by the `mongo-solid` command, unless `--port` is given. The development server always uses 3000. |
| `ENTRY_NODE` | | `true` compresses the responses of the server started by the `mongo-solid` command. |
| `ME_CONFIG_SITE_BASEURL` | `/` | Path the application is served under, for example `/mongo-solid`, when a reverse proxy forwards that path to it. Every page, API call and file is then below it, and the login cookie is kept to it. The slashes at its ends are optional. The development server always serves from the root. |

### HTTPS

The server of the `mongo-solid` command, which is also the one of the Docker image and of `yarn preview`, can serve HTTPS itself.

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_SITE_SSL_ENABLED` | `false` | Serve HTTPS instead of HTTP, on the same port. |
| `ME_CONFIG_SITE_SSL_CRT_PATH` | | Path of the certificate (`.pem`), followed by its intermediate certificates, if any. |
| `ME_CONFIG_SITE_SSL_KEY_PATH` | | Path of its private key (`.pem`), not protected by a passphrase. |

```sh
ME_CONFIG_SITE_SSL_ENABLED=true \
ME_CONFIG_SITE_SSL_CRT_PATH=/etc/mongo-solid/cert.pem \
ME_CONFIG_SITE_SSL_KEY_PATH=/etc/mongo-solid/key.pem \
mongo-solid --url mongodb://localhost:27017/mydb
```

- The command refuses to start when a file is missing, unreadable or invalid: it never falls back to HTTP.
- Relative paths start from the directory the command is run in.
- The files are read at startup: restart after renewing the certificate.
- Plain HTTP requests are not answered, nor redirected. [Health checks](#health-check) have to use HTTPS too.
- The port stays `3000` by default: set `PORT=443` for the standard one, which may need privileges.
- The [middleware](#middleware) and `yarn dev` ignore these variables: HTTPS is the matter of the server that listens.

For a test on your machine, a self-signed certificate will do, which browsers warn about:

```sh
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj /CN=localhost \
  -addext subjectAltName=DNS:localhost -keyout key.pem -out cert.pem
```

## Health check

For the probes of containers, orchestrators and load balancers.

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_HEALTH_CHECK_PATH` | `/status` | Path of the health check, below the [base URL](#server). |

- It answers `200` with `{"status":"ok"}` once MongoDB has been reached, and `503` with `{"status":"error","error":"No MongoDB connection"}` until then. The reason is in the logs.
- A check connects when nothing else has yet. With [several connections](#several-connections), all of them have to be reached.
- It does not ping MongoDB once connected: a server lost afterwards is not detected.
- While MongoDB cannot be reached, the answer takes as long as the driver tries, 30 seconds by default: `serverSelectionTimeoutMS` in the connection string shortens it.
- No authentication is asked for, as probes have no credentials.

## Middleware

The default export of the package sets the application up to be mounted in another one, as shown in the [README](../README.md#mounting-in-an-application). It takes a configuration, laid over the one read from the environment: what it leaves out keeps the value of its variable.

| Option | In place of | Description |
| - | - | - |
| `site.baseUrl` | `ME_CONFIG_SITE_BASEURL` | The path the application is mounted at. It has to be the same path. |
| `healthCheck.path` | `ME_CONFIG_HEALTH_CHECK_PATH` | Path of the [health check](#health-check) below the base URL. |
| `mongodb.connectionString` | `ME_CONFIG_MONGODB_URL` | MongoDB connection string. |
| `mongodb.admin` | `ME_CONFIG_MONGODB_ENABLE_ADMIN` | List every database and show statistics. |
| `mongodb.whitelist`, `mongodb.blacklist` | `ME_CONFIG_MONGODB_WHITELIST`, `ME_CONFIG_MONGODB_BLACKLIST` | Arrays of databases to [show, or to hide](#hiding-databases). |
| `mongodb.allowDiskUse` | `ME_CONFIG_MONGODB_ALLOW_DISK_USE` | Let queries and aggregations use temporary files. |
| `mongodb.awsDocumentDb` | `ME_CONFIG_MONGODB_AWS_DOCUMENTDB` | Avoid what Amazon DocumentDB does not support. |
| `mongodb.connectionOptions` | The [TLS](#tls) variables | [Options of the MongoDB driver](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/), added to the default ones. |
| `mongodb.oauth.issuer`, `mongodb.oauth.clientID`, `mongodb.oauth.clientSecret` | `ME_CONFIG_MONGODB_OAUTH_ISSUER`, `ME_CONFIG_MONGODB_OAUTH_CLIENTID`, `ME_CONFIG_MONGODB_OAUTH_CLIENTSECRET` | Log in to MongoDB with [OAuth](#oauth). |
| `mongodb.oauth.tokenParams` | `ME_CONFIG_MONGODB_OAUTH_SCOPE`, `ME_CONFIG_MONGODB_OAUTH_AUDIENCE` | Parameters of the token request: `scope`, `audience`, or any other. |
| `mongodb.oauth.clientAuthMethod` | | `client_secret_basic`, the default, or `client_secret_post`. |
| `options.documentsPerPage` | `ME_CONFIG_OPTIONS_DOCUMENTS_PER_PAGE` | How many documents or GridFS files to show per page. |
| `options.readOnly` | `ME_CONFIG_OPTIONS_READONLY` | Refuse every change. |
| `options.noDelete` | `ME_CONFIG_OPTIONS_NO_DELETE` | Refuse deletions. |
| `options.noExport` | `ME_CONFIG_OPTIONS_NO_EXPORT` | Hide the export buttons. |
| `options.gridFSEnabled` | `ME_CONFIG_SITE_GRIDFS_ENABLED` | Manage the files of [GridFS buckets](USAGE.md#gridfs). |
| `options.auth.enabled` | `ME_CONFIG_AUTH_COOKIE_ENABLED` | Ask for a password. |
| `options.auth.authCookiePassword` | `ME_CONFIG_AUTH_COOKIE_PASSWORD` | The password. |
| `options.auth.authCookieKey` | `ME_CONFIG_AUTH_COOKIE_KEY` | Name of the cookie that keeps the login. |
| `authStrategy` | `ME_CONFIG_AUTH_STRATEGY` | `basic`, `form` for the [sign-in form](#sign-in-form), or `oidc`. |
| `site.sessionSecret` | `ME_CONFIG_SITE_SESSIONSECRET` | Signs the sessions of the sign-in form. |
| `useBasicAuth` | `ME_CONFIG_BASICAUTH_ENABLED` | [Basic authentication](#basic-authentication). |
| `basicAuth.username`, `basicAuth.password` | `ME_CONFIG_BASICAUTH_USERNAME`, `ME_CONFIG_BASICAUTH_PASSWORD` | Its credentials. |
| `useOidcAuth` | `ME_CONFIG_OIDCAUTH_ENABLED` | [OpenID Connect](#openid-connect) authentication. |
| `oidcAuth.issuerBaseURL`, `oidcAuth.baseURL` | `ME_CONFIG_OIDCAUTH_ISSUER`, `ME_CONFIG_OIDCAUTH_BASEURL` | The provider, and the public URL of the application. |
| `oidcAuth.clientID`, `oidcAuth.clientSecret` | `ME_CONFIG_OIDCAUTH_CLIENTID`, `ME_CONFIG_OIDCAUTH_CLIENTSECRET` | The client. |
| `oidcAuth.secret` | `ME_CONFIG_OIDCAUTH_SECRET` | Signs the session cookie. |
| `oidcAuth.authorizationParams` | `ME_CONFIG_OIDCAUTH_AUTHORIZATION_PARAMS_SCOPE`, `ME_CONFIG_OIDCAUTH_ACRVALUES` | Parameters added to the authorization request: `scope`, `acr_values`, or any other. |
| `oidcAuth.clientAuthMethod` | | `client_secret_basic`, the default, or `client_secret_post`. |
| `oidcAuth.idpLogout` | | `false` to keep the session of the provider on sign out. |

`mongodb` can also be a list of connections: see [Several connections](#several-connections).

Before mounting it:

- **It is set up once per process.** The server is a module with a single configuration, so a second call is refused.
- **It does not change `NODE_ENV`.** The password is asked, and the CORS headers are sent, only when the application it is mounted in runs with `NODE_ENV=production`.
- **It asks for no [authentication](#authentication) unless configured to.** Put the one of the application in front of the path, or enable Basic, sign-in form or OpenID Connect authentication.
- **A body parser may run before it.** What `express.json()` or `express.urlencoded()` has already read is handed over. Uploads are read by the middleware itself: a parser of `multipart/form-data` ahead of it breaks the imports and the GridFS uploads.
- **It answers everything below its path**, with its own page for what it does not know. Mounted without a path, with `app.use(middleware)`, it lets through the requests outside of `site.baseUrl`.

## Several connections

The server can hold several connections at once: `mongodb` may be a list of connections instead of a single one, each with an optional `connectionName`. Databases are then listed as `<connectionName>_<database>`. Each connection has its own [`whitelist` and `blacklist`](#hiding-databases), which name databases without that prefix.

The [middleware](#middleware) takes such a list. Each connection is used as given, without the values of the environment:

```js
await mongoSolid({
  mongodb: [
    { connectionName: 'local', connectionString: 'mongodb://localhost:27017', admin: true },
    { connectionName: 'staging', connectionString: 'mongodb://staging.example.com:27017/shop' }
  ]
})
```

No environment variable lists the connections in mongo-express; in Mongo Solid, `ME_CONFIG_MONGODB_CONNECTIONS` (or `ME_CONFIG_MONGODB_CONNECTIONS_FILE`, which reads the whole file) accepts a JSON array with the same shape:

```sh
ME_CONFIG_MONGODB_CONNECTIONS='[{"connectionName":"local","connectionString":"mongodb://localhost:27017","admin":true},{"connectionName":"staging","connectionString":"mongodb://staging.example.com:27017/shop","blacklist":["admin"]}]'
```

- When set, it replaces `ME_CONFIG_MONGODB_URL` and the other single-connection variables: each entry is used as given.
- Every entry must be an object with a non-empty `connectionString`. Invalid JSON, an empty array, or a missing `connectionString` throws at startup.
- Passing `mongodb` to the [middleware](#middleware) overrides `ME_CONFIG_MONGODB_CONNECTIONS`.

## Accepted but ignored

These variables come from mongo-express. They are still read into the configuration, but nothing uses them: the features behind them are [not ported yet](../README.md#not-ported-yet).

- `ME_CONFIG_SITE_COOKIESECRET`, `ME_CONFIG_REQUEST_SIZE`
- `VCAP_APP_HOST`
- `ME_CONFIG_OPTIONS_EDITORTHEME`, `ME_CONFIG_OPTIONS_PERSIST_EDIT_MODE`, `ME_CONFIG_OPTIONS_COLLAPSIBLE_JSON`, `ME_CONFIG_OPTIONS_CONFIRM_DELETE`, `ME_CONFIG_OPTIONS_FULLWIDTH_LAYOUT`
