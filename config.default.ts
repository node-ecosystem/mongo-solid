import fs from 'node:fs'

/**
Accessing Bluemix variable to get MongoDB info
*/
function getBlueMixConfig() {
  const dbLabel = 'mongodb-2.4'
  const env = JSON.parse(process.env.VCAP_SERVICES!)
  if (env[dbLabel]) {
    return env[dbLabel][0].credentials as string
  }
}

function getFile(filePath: string | undefined) {
  if (filePath !== undefined && filePath) {
    try {
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath)
      }
    } catch (error) {
      console.error('Failed to read file', filePath, error)
    }
  }
  return null
}

function getFileEnv(envVariable: string) {
  const origVar = process.env[envVariable]
  const fileVar = process.env[envVariable + '_FILE']
  if (fileVar) {
    const file = getFile(fileVar)
    if (file) {
      return file.toString().split(/\r?\n/, 1)[0].trim()
    }
  }
  return origVar
}

function getBoolean(str: string | undefined, defaultValue = false) {
  return str ? str.toLowerCase() === 'true' : defaultValue
}

// A comma-separated list, empty when unset
function getList(str: string | undefined) {
  return str?.split(',').map((item) => item.trim()).filter(Boolean) ?? []
}

// A positive integer, or the default when unset or invalid
function getPositiveInteger(str: string | undefined, defaultValue: number) {
  const value = str?.trim()
  if (!value || !/^\d+$/.test(value)) return defaultValue
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : defaultValue
}

function getConnections(base: typeof defaultConnection): typeof defaultConnection {
  const fileVar = process.env.ME_CONFIG_MONGODB_CONNECTIONS_FILE
  const raw = fileVar ? getFile(fileVar)?.toString() : process.env.ME_CONFIG_MONGODB_CONNECTIONS
  if (!raw?.trim()) return base

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    throw new Error(`Invalid JSON in ME_CONFIG_MONGODB_CONNECTIONS: ${(error as Error).message}`, { cause: error })
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('ME_CONFIG_MONGODB_CONNECTIONS must be a non-empty JSON array of connections')
  }
  const connections = parsed.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new Error(`Invalid connection at index ${index} in ME_CONFIG_MONGODB_CONNECTIONS`)
    }
    const connection = entry as Record<string, unknown>
    if (typeof connection.connectionString !== 'string' || !connection.connectionString) {
      throw new Error(`Missing connectionString for connection ${index} in ME_CONFIG_MONGODB_CONNECTIONS`)
    }
    return {
      connectionString: connection.connectionString,
      ...(typeof connection.connectionName === 'string' && { connectionName: connection.connectionName }),
      connectionOptions: typeof connection.connectionOptions === 'object' && connection.connectionOptions !== null && !Array.isArray(connection.connectionOptions)
        ? connection.connectionOptions
        : { maxPoolSize: 4 },
      oauth: typeof connection.oauth === 'object' && connection.oauth !== null && !Array.isArray(connection.oauth)
        ? connection.oauth
        : {},
      allowDiskUse: Boolean(connection.allowDiskUse),
      admin: Boolean(connection.admin),
      awsDocumentDb: Boolean(connection.awsDocumentDb),
      whitelist: Array.isArray(connection.whitelist) ? connection.whitelist : [],
      blacklist: Array.isArray(connection.blacklist) ? connection.blacklist : []
    }
  })
  return connections as unknown as typeof defaultConnection
}

const defaultConnection = {
  // As recommended, a connection String is used instead of the individual params
  // More info here: https://docs.mongodb.com/manual/reference/connection-string
  // Setting the connection string will only give access to that database
  // to see more databases you need to set mongodb.admin to true
  // If a connection string options such as server/port/etc are ignored
  connectionString: process.env.VCAP_SERVICES ? getBlueMixConfig()! : process.env.ME_CONFIG_MONGODB_URL!,

  /**
  @type {import('mongodb').MongoClientOptions}
  */
  connectionOptions: {
    // tls: connect to the server using secure SSL
    tls: getBoolean(process.env.ME_CONFIG_MONGODB_SSL),

    // tlsAllowInvalidCertificates: validate mongod server certificate against CA
    tlsAllowInvalidCertificates: getBoolean(process.env.ME_CONFIG_MONGODB_TLS_ALLOW_CERTS, true),

    // tlsCAFile: single PEM file on disk
    tlsCAFile: process.env.ME_CONFIG_MONGODB_TLS_CA_FILE,

    // tlsCertificateKeyFile: client cert+key PEM file on disk
    tlsCertificateKeyFile: process.env.ME_CONFIG_MONGODB_TLS_CERT_KEY_FILE,

    // tlsCertificateKeyFilePassword: password for the client key PEM
    tlsCertificateKeyFilePassword: process.env.ME_CONFIG_MONGODB_TLS_CERT_KEY_FILE_PASSWORD,

    // tlsCRLFile: certificate revocation list, so revoked server certs are rejected
    tlsCRLFile: process.env.ME_CONFIG_MONGODB_TLS_CRL_FILE,

    // maxPoolSize: size of connection pool (number of connections to use)
    maxPoolSize: 4
  },

  // Log in to MongoDB with an OAuth 2.0 access token (MONGODB-OIDC) instead of a password: Mongo
  // Solid asks the authorization server for it with the client credentials grant
  oauth: {
    issuer: getFileEnv('ME_CONFIG_MONGODB_OAUTH_ISSUER'),
    clientID: getFileEnv('ME_CONFIG_MONGODB_OAUTH_CLIENTID'),
    clientSecret: getFileEnv('ME_CONFIG_MONGODB_OAUTH_CLIENTSECRET'),
    clientAuthMethod: 'client_secret_basic',
    // Parameters of the token request, only sent when set
    tokenParams: {
      scope: getFileEnv('ME_CONFIG_MONGODB_OAUTH_SCOPE'),
      audience: getFileEnv('ME_CONFIG_MONGODB_OAUTH_AUDIENCE')
    }
  },

  // set allowDiskUse to true to remove the limit of 100 MB of RAM on each aggregation pipeline stage
  // https://www.mongodb.com/docs/v5.0/core/aggregation-pipeline-limits/#memory-restrictions
  allowDiskUse: getBoolean(process.env.ME_CONFIG_MONGODB_ALLOW_DISK_USE),

  // set admin to true if you want to turn on admin features
  // if admin is true, the auth list below will be ignored
  // if admin is true, you will need to enter an admin username/password below (if it is needed)
  admin: getBoolean(process.env.ME_CONFIG_MONGODB_ENABLE_ADMIN),

  // This flag enhance AWS DocumentDB compatibility
  awsDocumentDb: getBoolean(process.env.ME_CONFIG_MONGODB_AWS_DOCUMENTDB, false),

  // whitelist: hide all databases except the ones in this list  (empty list for no whitelist)
  whitelist: getList(getFileEnv('ME_CONFIG_MONGODB_WHITELIST')),

  // blacklist: hide databases listed in the blacklist (empty list for no blacklist)
  blacklist: getList(getFileEnv('ME_CONFIG_MONGODB_BLACKLIST'))
}

// Static load at runtime doesn't work with Vite because env var aren't loaded by default;
export const ConfigDefault = {
  mongodb: getConnections(defaultConnection),

  site: {
    // baseUrl: the URL that mongo express will be located at - Remember to add the forward slash at the start and end!
    baseUrl: process.env.ME_CONFIG_SITE_BASEURL || '/',
    cookieKeyName: 'mongo-express',
    cookieSecret: process.env.ME_CONFIG_SITE_COOKIESECRET,
    host: process.env.VCAP_APP_HOST || 'localhost',
    port: process.env.PORT || 8081,
    requestSizeLimit: process.env.ME_CONFIG_REQUEST_SIZE || '50mb',
    // Signs the sessions of the sign-in form
    sessionSecret: getFileEnv('ME_CONFIG_SITE_SESSIONSECRET')
  },

  healthCheck: {
    // path: the Path that mongo express healthcheck will be serve - Remember to add the forward slash at the start!
    path: process.env.ME_CONFIG_HEALTH_CHECK_PATH || '/status'
  },

  // How visitors authenticate: 'basic' (prompt of the browser), 'form' (sign-in page, with the
  // credentials of basicAuth) or 'oidc'. Left unset it follows useBasicAuth and useOidcAuth
  authStrategy: getFileEnv('ME_CONFIG_AUTH_STRATEGY')?.trim().toLowerCase(),

  // set useBasicAuth to true if you want to authenticate mongo-express logins
  // this will be false unless ME_CONFIG_BASICAUTH_ENABLED is set to the true
  // ME_CONFIG_BASICAUTH is its former name: ignoring it would leave an instance open
  useBasicAuth: getBoolean(getFileEnv('ME_CONFIG_BASICAUTH_ENABLED') || getFileEnv('ME_CONFIG_BASICAUTH')),

  basicAuth: {
    username: getFileEnv('ME_CONFIG_BASICAUTH_USERNAME') || 'admin',
    password: getFileEnv('ME_CONFIG_BASICAUTH_PASSWORD') || 'pass'
  },

  useOidcAuth: getBoolean(getFileEnv('ME_CONFIG_OIDCAUTH_ENABLED')),
  oidcAuth: {
    issuerBaseURL: getFileEnv('ME_CONFIG_OIDCAUTH_ISSUER'),
    baseURL: getFileEnv('ME_CONFIG_OIDCAUTH_BASEURL') || process.env.ME_CONFIG_SITE_BASEURL || '/',
    clientAuthMethod: 'client_secret_basic',
    clientSecret: getFileEnv('ME_CONFIG_OIDCAUTH_CLIENTSECRET'),
    clientID: getFileEnv('ME_CONFIG_OIDCAUTH_CLIENTID'),
    secret: getFileEnv('ME_CONFIG_OIDCAUTH_SECRET'),
    idpLogout: true,
    authorizationParams: {
      response_type: 'code',
      scope: getFileEnv('ME_CONFIG_OIDCAUTH_AUTHORIZATION_PARAMS_SCOPE') || 'openid profile email',
      // Only sent when set
      acr_values: getFileEnv('ME_CONFIG_OIDCAUTH_ACRVALUES')
    }
  },

  options: {
    // Display startup text on console
    console: true,

    // TODO add to README
    auth: {
      // set to true if you want to authenticate mongo-solid logins
      // against credentials stored in browser local storage (in addition to basic auth)
      enabled: getBoolean(getFileEnv('ME_CONFIG_AUTH_COOKIE_ENABLED')),
      // key to lookup in browser local storage for username
      authCookieKey: getFileEnv('ME_CONFIG_AUTH_COOKIE_KEY') || 'mongo-solid-key',
      // key to lookup in browser local storage for password
      authCookiePassword: getFileEnv('ME_CONFIG_AUTH_COOKIE_PASSWORD') || 'mongo-solid-password'
    },

    // documentsPerPage: how many documents you want to see at once in collection view
    documentsPerPage: getPositiveInteger(process.env.ME_CONFIG_OPTIONS_DOCUMENTS_PER_PAGE, 10),

    // gridFSEnabled: if gridFSEnabled is set to 'true', you will be able to manage uploaded files
    // ( ak. grids, gridFS )
    gridFSEnabled: getBoolean(process.env.ME_CONFIG_SITE_GRIDFS_ENABLED),

    // editorTheme: Name of the theme you want to use for displaying documents
    // See https://codemirror.net/5/demo/theme.html for all examples
    editorTheme: process.env.ME_CONFIG_OPTIONS_EDITORTHEME || 'rubyblue',

    // Maximum size of a single property & single row
    // Reduces the risk of sending a huge amount of data when viewing collections
    maxPropSize: (100 * 1000), // default 100KB
    maxRowSize: (1000 * 1000), // default 1MB

    // The options below aren't being used yet

    // cmdType: the type of command line you want mongo express to run
    // values: eval, subprocess
    //   eval - uses db.eval. commands block, so only use this if you have to
    //   subprocess - spawns a mongo command line as a subprocess and pipes output to mongo express
    cmdType: 'eval',

    // subprocessTimeout: number of seconds of non-interaction before a subprocess is shut down
    subprocessTimeout: 300,

    // readOnly: if readOnly is true, components of writing are not visible.
    readOnly: getBoolean(process.env.ME_CONFIG_OPTIONS_READONLY),

    // persistEditMode: if set to true, remain on same page after clicked on Save button
    persistEditMode: getBoolean(process.env.ME_CONFIG_OPTIONS_PERSIST_EDIT_MODE),

    // collapsibleJSON: if set to true, jsons will be displayed collapsible
    collapsibleJSON: getBoolean(process.env.ME_CONFIG_OPTIONS_COLLAPSIBLE_JSON, true),

    // collapsibleJSONDefaultUnfold: if collapsibleJSON is set to `true`, this defines default level
    // to which JSONs are displayed unfolded; use number or "all" to unfold all levels
    collapsibleJSONDefaultUnfold: 1,

    // logger: this object will be used to initialize router logger (morgan)
    logger: {},

    // confirmDelete: if confirmDelete is set to 'true', a modal for confirming deletion is
    // displayed before deleting a document/collection
    confirmDelete: getBoolean(process.env.ME_CONFIG_OPTIONS_CONFIRM_DELETE),

    // noExport: if noExport is set to true, we won't show export buttons
    noExport: getBoolean(process.env.ME_CONFIG_OPTIONS_NO_EXPORT),

    // fullwidthLayout: if set to true an alternative page layout is used utilizing full window width
    fullwidthLayout: getBoolean(process.env.ME_CONFIG_OPTIONS_FULLWIDTH_LAYOUT),

    // noDelete: if noDelete is set to true, we won't show delete buttons
    noDelete: getBoolean(process.env.ME_CONFIG_OPTIONS_NO_DELETE)
  }
}

export const IS_PRODUCTION = process.env.NODE_ENV === 'production'

export type Config = typeof ConfigDefault
export type MongoDb = typeof defaultConnection & {
  connectionName?: string
}
