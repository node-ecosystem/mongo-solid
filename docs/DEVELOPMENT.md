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
| `src/server/index.ts` | The Hono application: the API, then the pages. |
| `src/server/apiRoutes.ts` | `POST /api/<function>` and the login. |
| `src/server/api/` | The API functions, one per file. |
| `src/server/db.ts` | The connections, and the lists of databases and collections. |
| `src/server/utils/` | The export of a collection in each format. |
| `src/utils/` | Queries, validations and conversions, shared by the server and the components. |
| `bin/mongo-solid.mjs` | The `mongo-solid` command of the npm package, which is the production server: its options, static files, then the application. |
| `api/ssr.js`, `vercel.json` | The entry and the settings for Vercel. |
| `docker/` | The image and the Compose files. |
| `test/` | The tests, laid out like `src/`. |

## The API

The interface calls the server with `apiCall('/api/<function>', body)`. Each function is a file in `src/server/api/` whose default export takes the body and returns either an object, sent as JSON, or a `Response`, for a download.

To add a function, create its file and list it in `src/server/api/index.ts`. The types of `apiCall` follow from that list. A function should:

- Start with `checkOptions({ readOnly: false })` if it changes anything, and add `noDelete: false` if it deletes. Hiding a button is not enough, since the API can be called directly.
- Call `connectClient()` before reading the databases or collections.
- Open a database with `getDb(database)`, which finds the connection it belongs to.
- Throw an `HTTPException` for an expected failure. Its message is shown to the user; any other error is answered with a generic 500.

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

The npm package holds `bin/` and the build in `dist/`, nothing of the sources. `npm pack --dry-run`, after `yarn build`, lists what would be published.

[publish.yml](../.github/workflows/publish.yml) publishes it:

1. Set the new `version` in `package.json`.
2. Commit it with a message starting with `release:` and push to `master`.

The workflow builds the application, publishes the package to npm and creates the GitHub release `v<version>`, whose notes are the features and fixes committed since the previous release. It needs the `NPM_TOKEN` secret in the `release` environment of the repository.

## Conventions

- A package goes in `dependencies` only if the built server or `bin/mongo-solid.mjs` imports it when running: those are installed along with the npm package. What Vite bundles goes in `devDependencies`.
- Never put `config` or `config.options` in the data of a page. That data is embedded in the HTML of every visitor, logged in or not, and the configuration holds the password. An option the interface needs is added to the list in `src/server/clientOptions.ts`.
- Import the BSON classes from `mongodb`, not from `bson`. The `bson` dependency stays in `package.json` because the document parser requires it.
- No semicolons, single quotes, no trailing commas: `yarn lint` enforces them.
- Files end lines with LF.
