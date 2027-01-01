import type { IncomingMessage, ServerResponse } from 'node:http'

import type { MongoClientOptions } from 'mongodb'

export interface Connection {
  /** MongoDB connection string. Without `admin`, it has to name the database to open. */
  connectionString: string
  /** Prefix of the databases of this connection, when there are several connections. */
  connectionName?: string
  /** Options of the MongoDB driver. */
  connectionOptions?: MongoClientOptions
  /** Log in to MongoDB with an OAuth 2.0 access token (`MONGODB-OIDC`) instead of a password. */
  oauth?: {
    /** URL of the authorization server, which serves its discovery document. */
    issuer?: string
    clientID?: string
    clientSecret?: string
    /** How the client secret is sent. `client_secret_basic` by default. */
    clientAuthMethod?: 'client_secret_basic' | 'client_secret_post'
    /** Parameters of the token request. */
    tokenParams?: {
      scope?: string
      audience?: string
      [name: string]: string | undefined
    }
  }
  /** List every database of the server and show statistics. */
  admin?: boolean
  /** The only databases to show, by name. Every database when empty. */
  whitelist?: string[]
  /** Databases to hide, by name. */
  blacklist?: string[]
  /** Let queries and aggregations use temporary files. */
  allowDiskUse?: boolean
  /** Avoid what Amazon DocumentDB does not support. */
  awsDocumentDb?: boolean
}

/** What is left out keeps the value of its `ME_CONFIG_*` environment variable. */
export interface Config {
  /** One connection, or a list of them. */
  mongodb?: Partial<Connection> | Connection[]
  site?: {
    /** The path the application is mounted at: `/mongo-solid`. At the root by default. */
    baseUrl?: string
    /** Signs the sessions of the sign-in form. A random one by default. */
    sessionSecret?: string
  }
  healthCheck?: {
    /** Path of the health check below the base URL, answered without authentication. `/status` by default. */
    path?: string
  }
  /** `form` asks for the username and password of `basicAuth` on a sign-in page. */
  authStrategy?: 'basic' | 'form' | 'oidc'
  /** Ask for the username and password of `basicAuth`, whatever `NODE_ENV` is. */
  useBasicAuth?: boolean
  basicAuth?: {
    username?: string
    password?: string
  }
  /** Sign the visitors in with an OpenID Connect provider, as set by `oidcAuth`. */
  useOidcAuth?: boolean
  oidcAuth?: {
    /** URL of the provider, which serves its discovery document. */
    issuerBaseURL?: string
    /** The full public URL of the application. `<baseURL>/callback` is its redirect URI. */
    baseURL?: string
    clientID?: string
    clientSecret?: string
    /** How the client secret is sent. `client_secret_basic` by default. */
    clientAuthMethod?: 'client_secret_basic' | 'client_secret_post'
    /** At least 8 characters: signs the session cookie. */
    secret?: string
    /** End the session of the provider on logout too. `true` by default. */
    idpLogout?: boolean
    /** Parameters added to the authorization request. */
    authorizationParams?: {
      scope?: string
      acr_values?: string
      [name: string]: string | undefined
    }
  }
  options?: {
    /** How many documents or GridFS files to show per page. `10` by default. */
    documentsPerPage?: number
    /** Refuse every change. */
    readOnly?: boolean
    /** Refuse deletions. */
    noDelete?: boolean
    /** Hide the export buttons. */
    noExport?: boolean
    /** Ask for a password. It is only asked when `NODE_ENV` is `production`. */
    auth?: {
      enabled?: boolean
      /** Name of the cookie that keeps the login. */
      authCookieKey?: string
      /** The password. */
      authCookiePassword?: string
    }
  }
}

/** A middleware for Express, Connect and `node:http`, which also carries its Fetch API handler. */
export interface MongoSolid {
  (req: IncomingMessage, res: ServerResponse, next?: (error?: unknown) => void): void | Promise<void>
  /** For what serves a Fetch API handler: Hono, Bun, Deno. Give it the request with its whole URL. */
  fetch: (request: Request) => Response | Promise<Response>
}

/**
The application, to mount in another one at `config.site.baseUrl`.

It can be set up once per process.
*/
export default function mongoSolid(config?: Config): Promise<MongoSolid>
