# Development

## Setup

```sh
corepack enable
yarn install
```

Add a `.env` file with at least `ME_CONFIG_MONGODB_URL` (see [CONFIGURATION.md](CONFIGURATION.md)), then start the development server on <http://localhost:3000>:

```sh
yarn dev
```

Node.js 22.12 or later runs the application; the tests need 22.18 or later.

### Yarn Plug'n'Play

Dependencies are installed with Yarn Plug'n'Play, so there is no `node_modules` folder:

- Run Node.js scripts with `yarn node`, not `node`, or the packages are not found.
- In VS Code, install the recommended extensions and accept the prompt to use the workspace version of TypeScript. The editor settings point at the SDKs in `.yarn/sdks`; `yarn sdks vscode` regenerates them.

## Scripts

| Script | Does |
| - | - |
| `yarn dev` | Starts the development server on port 3000. |
| `yarn build` | Builds the client and the server into `dist/`. |
| `yarn build:client`, `yarn build:server` | Builds one of the two. |
| `yarn preview` | Runs the build in production mode, with the variables of `.env`. |
| `yarn test` | Runs the tests. |
| `yarn type:check` | Checks the types with `tsc`. |
| `yarn lint` | Lints `src/` and the configuration files. |
| `yarn lint:test` | Lints `test/`. |
| `yarn od` | Lists outdated dependencies. |

## Project layout

| Path | Content |
| - | - |
| `config.default.ts` | The configuration, read from the environment. |
| `src/pages/` | The routes, by file name. `+data.ts` loads the data of a page on the server, `+Page.tsx` renders it. |
| `src/components/` | The SolidJS components, one folder per page, and `common/` for the shared ones. |
| `src/server/index.ts` | The Hono application: the health check, the authentication, the API, then the pages. |
| `src/server/healthCheck.ts` | The health check. |
| `src/server/auth.ts` | The authentication of the requests, and Basic authentication. |
| `src/server/authStrategy.ts` | Which authentications are enabled. |
| `src/server/formAuth.ts` | The sign-in form. |
| `src/server/oidc.ts` | OpenID Connect authentication. |
| `src/server/session.ts` | What the sign-in form and OpenID Connect share. |
| `src/server/mongoOAuth.ts` | The OAuth login to MongoDB. |
| `src/server/openidClient.ts` | What OpenID Connect and the OAuth login to MongoDB share. |
| `src/server/apiRoutes.ts` | `POST /api/<function>`, the login and the download of a GridFS file. |
| `src/server/api/` | The API functions, one per file. |
| `src/server/db.ts` | The connections, and the lists of databases and collections. |
| `src/server/utils/` | The export of a collection in each format, and what the GridFS functions share. |
| `src/utils/` | Queries, validations and conversions, shared by the server and the components. |
| `lib/middleware.mjs` | The entry of the npm package: sets the built server up with a configuration and a base URL, adds the static files, and returns it as a middleware. Its types are in `lib/middleware.d.mts`. |
| `bin/mongo-solid.mjs` | The `mongo-solid` command of the npm package, which is the production server: its options, then the middleware on a port. |
| `api/ssr.js`, `vercel.json` | The entry and the settings for Vercel. |
| `docker/` | The image and the Compose files. |
| `test/` | The tests, laid out like `src/`. |

## The API

The interface calls the server with `apiCall('/api/<function>', body)`. Each function is a file in `src/server/api/` whose default export takes the body and returns either an object, sent as JSON, or a `Response`, for a download. The one download which is not a function is `GET /api/gridfsDownload`: a link, so that the browser saves a large file as it arrives instead of holding it in memory.

To add a function, create its file and list it in `src/server/api/index.ts`. The types of `apiCall` follow from that list. A function should:

- Start with `checkOptions({ readOnly: false })` if it changes anything, and add `noDelete: false` if it deletes. Hiding a button is not enough, since the API can be called directly.
- Call `connectClient()` before reading the databases or collections.
- Open a database with `getDb(database)`, which finds the connection it belongs to.
- Throw an `HTTPException` for an expected failure. Its message is shown to the user; any other error is answered with a generic 500.

## The base URL

The npm package is mounted at any path, so nothing in the application may assume it is served from the root:

- Write the URLs of the application with `withBase()` from `src/utils/withBase.ts`: `withBase('/db/shop')` for an `href`, a `fetch()` or a `window.open()`. `navigate()` adds the base by itself, so it takes the path alone.
- The server knows the base as `config.site.baseUrl`. The routes of `src/server/index.ts` are already below it.

`yarn dev` always serves from the root, where a forgotten `withBase()` goes unnoticed. To try a base URL, add `ME_CONFIG_SITE_BASEURL=/mongo-solid` to `.env` and run the build, which is then at <http://localhost:3000/mongo-solid>:

```sh
yarn build
yarn preview
```

One build serves every base URL. Vite and vike-lite fix it when building, so `mountableBuild()` in `vite.config.ts` makes the built code read it when it runs: from `ME_CONFIG_SITE_BASEURL` on the server, which `lib/middleware.mjs` sets, and in the browser from a script of `src/pages/+Head.tsx`. It also keeps vike-lite in production whatever the `NODE_ENV` of the application the package is mounted in. The build fails if a new version of vike-lite reads the base URL in a way it does not recognise.

## Tests

The tests run on the Node.js test runner, `node:test` with `node:assert`, straight from the TypeScript sources. They need no build, no MongoDB server and no test framework.

```sh
yarn test
yarn node --import ./test/register.mjs --test test/utils/queries.test.ts
```

- A test file sits at the path of the module it covers: `src/utils/queries.ts` is tested by `test/utils/queries.test.ts`.
- `test/register.mjs` lets Node.js resolve the `@/` alias and the imports without extension that the sources use.
- `installFakeMongo()` in `test/helpers/fakeMongo.ts` replaces the connection with a fake client that records the operations it is asked for. API functions are tested against it.
- Values returned by `toBSON()` are not instances of the BSON classes exported by `mongodb`. Compare them with `canonical()` from `test/helpers/bson.ts`.
- Each test file runs in its own process, so a file may set environment variables before importing the sources, as `test/server/apiRoutes.auth.test.ts` does.
- Components are not covered: only `.ts` modules can be loaded this way.
- A known defect can be recorded as a test with the `todo` option. It runs and reports why it fails without failing the suite; remove the option once the defect is fixed.

## Releasing

The npm package holds `bin/`, `lib/` and the build in `dist/`, nothing of the sources. `npm pack --dry-run`, after `yarn build`, lists what would be published.

[publish.yml](../.github/workflows/publish.yml) publishes it:

1. Set the new `version` in `package.json`.
2. Commit it with a message starting with `release:` and push to `master`.

The workflow builds the application, publishes the package to npm and creates the GitHub release `v<version>`, whose notes are the features and fixes committed since the previous release. It needs the `NPM_TOKEN` secret in the `release` environment of the repository.

## Conventions

- A package goes in `dependencies` only if the built server, `lib/middleware.mjs` or `bin/mongo-solid.mjs` imports it when running: those are installed along with the npm package. What Vite bundles goes in `devDependencies`. A package which only an optional feature needs goes in `optionalDependencies`, and is loaded with `import()` when the feature is enabled, as `openid-client` is.
- Never put `config` or `config.options` in the data of a page. That data is embedded in the HTML of every visitor, logged in or not, and the configuration holds the password. An option the interface needs is added to the list in `src/server/clientOptions.ts`.
- Import the BSON classes from `mongodb`, not from `bson`. The `bson` dependency stays in `package.json` because the document parser requires it.
- No semicolons, single quotes, no trailing commas: `yarn lint` enforces them.
- Files end lines with LF.
