# Mongo Solid

A web-based MongoDB admin interface built with [SolidJS](https://www.solidjs.com), [Hono](https://hono.dev), [Vike Lite](https://github.com/node-ecosystem/vike-lite), [Tailwind CSS](https://tailwindcss.com) and [daisyUI](https://daisyui.com). Pages are rendered on the server.

Mongo Solid is a rewrite of [mongo-express](https://github.com/mongo-express/mongo-express) on a current stack. It keeps the `ME_CONFIG_*` environment variables of mongo-express, but only part of its features are ported so far: see [Not ported yet](#not-ported-yet).

> [!WARNING]
> Mongo Solid is a development tool. Whoever can reach it can read and change every database its connection string gives access to. Run it on a network you trust and read [Security](#security) before exposing it.

## Features

- Browse databases, collections and documents
- Create and delete databases; create, rename, compact and delete collections
- Add, edit and delete documents in an editor with syntax highlighting, validated as you type
- Write documents in MongoDB shell syntax: `ObjectId()`, `ISODate()`, `UUID()`, `NumberLong()` and the other BSON types
- Search by a single field, by a `find` query with a projection, or with an aggregation pipeline
- Sort by one or more columns and page through the results
- Create and drop indexes
- Export a collection or a search as JSON, NDJSON or CSV, and import those files back
- Delete all the documents matching a search
- Preview images, audio and video stored as data URIs; collapse nested values
- List, upload, download and delete the files of [GridFS buckets](docs/USAGE.md#gridfs), when enabled
- Server, database and collection statistics, when connected as an admin
- Read-only, no-delete and no-export modes
- [Health check](docs/CONFIGURATION.md#health-check) endpoint for containers and load balancers
- [Hide databases](docs/CONFIGURATION.md#hiding-databases) with a whitelist or a blacklist
- Optional [Basic, sign-in form or OpenID Connect authentication](docs/CONFIGURATION.md#authentication), or a single password in production
- Logs in to MongoDB with a password or with an [OAuth access token](docs/CONFIGURATION.md#oauth)
- Runs on its own, under a base URL, or mounted in an Express, Connect or Hono application
- Serves [HTTPS](docs/CONFIGURATION.md#https) with your own certificate
- Works on small screens

## Requirements

- Node.js 22.12 or later
- A MongoDB server to connect to

## Quick start

Run it from npm with the connection string of your server. Without admin access it must name the database to open:

```sh
npx mongo-solid --url mongodb://localhost:27017/mydb
```

Then open <http://localhost:3000>. To keep the `mongo-solid` command instead:

```sh
npm install -g mongo-solid
mongo-solid --url mongodb://localhost:27017/mydb
```

| Option | Description |
| - | - |
| `-U`, `--url <url>` | MongoDB connection string. Same as `ME_CONFIG_MONGODB_URL`. |
| `-a`, `--admin` | List every database of the server and show its statistics. Same as `ME_CONFIG_MONGODB_ENABLE_ADMIN=true`. The user of the connection string needs the rights to list databases and read the server status. |
| `-p`, `--port <port>` | Port to listen on. Same as `PORT`. |
| `-V`, `--version` | Print the version. |
| `-h`, `--help` | Print the options. |

Other processes of the machine can see the arguments of a command: when the connection string holds a password, set `ME_CONFIG_MONGODB_URL` rather than passing `--url`.

## Configuration

Everything is configured with environment variables. The ones used most:

| Name | Default | Description |
| - | - | - |
| `ME_CONFIG_MONGODB_URL` | | MongoDB [connection string](https://www.mongodb.com/docs/manual/reference/connection-string/). Required. |
| `ME_CONFIG_MONGODB_OAUTH_ISSUER` | | Log in to MongoDB with an [OAuth](docs/CONFIGURATION.md#oauth) access token instead of a password, with `ME_CONFIG_MONGODB_OAUTH_CLIENTID` and `ME_CONFIG_MONGODB_OAUTH_CLIENTSECRET`. |
| `ME_CONFIG_MONGODB_ENABLE_ADMIN` | `false` | List every database and show statistics. |
| `ME_CONFIG_MONGODB_WHITELIST`, `ME_CONFIG_MONGODB_BLACKLIST` | | Databases to [show, or to hide](docs/CONFIGURATION.md#hiding-databases), separated by commas. |
| `ME_CONFIG_OPTIONS_READONLY` | `false` | Refuse every change and hide the controls for them. |
| `ME_CONFIG_OPTIONS_NO_DELETE` | `false` | Refuse deletions and hide the controls for them. |
| `ME_CONFIG_OPTIONS_NO_EXPORT` | `false` | Hide the export buttons. |
| `ME_CONFIG_SITE_GRIDFS_ENABLED` | `false` | Manage the files of [GridFS buckets](docs/USAGE.md#gridfs). |
| `ME_CONFIG_BASICAUTH_ENABLED` | `false` | Ask for a username and a password with HTTP Basic authentication. |
| `ME_CONFIG_AUTH_STRATEGY` | | `form` asks for them on a [sign-in page](docs/CONFIGURATION.md#sign-in-form) instead. `basic` and `oidc` enable the corresponding authentication. |
| `ME_CONFIG_BASICAUTH_USERNAME`, `ME_CONFIG_BASICAUTH_PASSWORD` | `admin`, `pass` | The credentials. Set your own. |
| `ME_CONFIG_OIDCAUTH_ENABLED` | `false` | Sign in with an [OpenID Connect](docs/CONFIGURATION.md#openid-connect) provider. |
| `ME_CONFIG_AUTH_COOKIE_ENABLED` | `false` | Ask for a password. Production only. |
| `ME_CONFIG_AUTH_COOKIE_PASSWORD` | `mongo-solid-password` | The password. Set your own. |
| `PORT` | `3000` | Port of the production server. |
| `ME_CONFIG_SITE_SSL_ENABLED` | `false` | Serve [HTTPS](docs/CONFIGURATION.md#https), with `ME_CONFIG_SITE_SSL_CRT_PATH` and `ME_CONFIG_SITE_SSL_KEY_PATH`. |

The full list, including TLS, is in [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## Mounting in an application

Like mongo-express, the package is also a middleware. Give it the path it is mounted at as `site.baseUrl`:

```js
import express from 'express'
import mongoSolid from 'mongo-solid'

const app = express()

app.use('/mongo-solid', await mongoSolid({
  site: { baseUrl: '/mongo-solid' },
  mongodb: { connectionString: 'mongodb://localhost:27017', admin: true }
}))
```

The same function serves Connect and `node:http`. For a server made of Fetch API handlers, such as Hono, it carries one as `fetch`:

```js
import { Hono } from 'hono'
import mongoSolid from 'mongo-solid'

const app = new Hono()
const { fetch } = await mongoSolid({ site: { baseUrl: '/mongo-solid' } })

app.all('/mongo-solid', (c) => fetch(c.req.raw))
app.all('/mongo-solid/*', (c) => fetch(c.req.raw))
```

What the configuration leaves out keeps the value of its `ME_CONFIG_*` variable. The options, and what to know before mounting, are in [docs/CONFIGURATION.md](docs/CONFIGURATION.md#middleware).

To serve the `mongo-solid` command itself under a path, behind a reverse proxy for instance, set `ME_CONFIG_SITE_BASEURL=/mongo-solid`.

## Running from source

This needs [Yarn 4](https://yarnpkg.com), provided by Corepack (`corepack enable`):

```sh
git clone https://github.com/node-ecosystem/mongo-solid.git
cd mongo-solid
corepack enable
yarn install
```

Create a `.env` file with the connection string:

```sh
ME_CONFIG_MONGODB_URL=mongodb://localhost:27017/mydb
```

Start the development server and open <http://localhost:3000>:

```sh
yarn dev
```

To run it in production, build the application, then start it. `yarn preview` runs the build with `NODE_ENV=production` and reads the variables from `.env`:

```sh
yarn build
yarn preview
```

To take the variables from the environment instead of `.env`, run the command of the npm package directly. It accepts the same options:

```sh
yarn node bin/mongo-solid.mjs
```

Other ways to run it:

- **Docker**: an image definition and Compose files are in [docker/](docker/DOCKER.md).
- **Vercel**: the repository contains a `vercel.json` and the serverless entry `api/ssr.js`. Set the environment variables in the project settings.

## Security

- **Without authentication, access is open.** Anyone who can reach the server has the rights of the connection string.
- **Mounted in an application, it is as reachable as that application.** Put the authentication of the application in front of the path it is mounted at, or enable Basic, sign-in form or OpenID Connect authentication.
- **The server listens on every network interface**, not only on `localhost`. Other machines of the network can reach it unless a firewall stops them.
- **OpenID Connect lets in every account the provider accepts.** There is no list of users or roles in Mongo Solid: restrict who may use the client at the provider.
- **The default username and password, `admin` and `pass`, are public.** Basic authentication and the sign-in form both use them: set your own, and serve the application over HTTPS as the password travels with the requests.
- **The password of `ME_CONFIG_AUTH_COOKIE_*` is only asked in production**, that is with `NODE_ENV=production`. The `mongo-solid` command runs in production unless `NODE_ENV` is set to something else; `yarn dev` never asks for it, and neither does the middleware in an application that does not run in production. Basic, sign-in form and OpenID Connect authentication apply whatever `NODE_ENV` is.
- **That password is a convenience, not a security boundary.** It is a single shared secret kept in a cookie, and its default value is public. Use OpenID Connect, a VPN or a reverse proxy that authenticates users if Mongo Solid must be reachable from outside.
- **Its login needs HTTPS.** The cookie is marked `Secure`, so browsers only keep it over HTTPS or on `localhost`.
- **Plain HTTP is the default.** Enable [HTTPS](docs/CONFIGURATION.md#https), or put a reverse proxy that terminates TLS in front, before sending passwords over a network.
- **Cross-origin requests are allowed in production.** The server answers with permissive CORS headers.
- **Read-only and no-delete are enforced by the server**, not only hidden in the interface. No-export only hides the buttons.
- **The whitelist and the blacklist are not access control.** Mongo Solid refuses requests for a hidden database, but its connection can still read it. Restrict the rights of the MongoDB user to keep data private.
- **Documents and queries are parsed, not executed.** Only values and the BSON constructors are accepted; other JavaScript is rejected.

## Documentation

- [Usage](docs/USAGE.md): searching, document syntax and BSON types, import and export, GridFS, limitations
- [Configuration](docs/CONFIGURATION.md): every environment variable, and the configuration of the middleware
- [Docker](docker/DOCKER.md): building the image and running it with Compose
- [Development](docs/DEVELOPMENT.md): project layout, scripts, tests

## Not ported yet

These mongo-express features are not available. Their `ME_CONFIG_*` variables are accepted and ignored:

- Declaring several connections with environment variables (the [middleware](docs/CONFIGURATION.md#middleware) takes a list of them)
- Choosing the number of documents per page (it is 10)

Upstream changes to evaluate:

- [mongo-express#1809](https://github.com/mongo-express/mongo-express/pull/1809)
- [mongo-express#1877](https://github.com/mongo-express/mongo-express/pull/1877)

Pull requests are welcome.

## License

[MIT](LICENSE)
