import type { MongoClientOptions } from 'mongodb'

import { ConfigDefault, type Config, type MongoDb } from '../../config.default'

export { ConfigDefault as default, type Config, type MongoDb } from '../../config.default'

type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T

type CustomConnection = Omit<Partial<MongoDb>, 'connectionOptions' | 'oauth'> & {
  connectionOptions?: MongoClientOptions
  oauth?: DeepPartial<MongoDb['oauth']>
}

// What the middleware is given: any part of the configuration, with one connection or a list of them
export type CustomConfig = Omit<DeepPartial<Config>, 'mongodb'> & { mongodb?: CustomConnection | CustomConnection[] }

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype
}

function merge(target: Record<string, unknown>, source: Record<string, unknown>) {
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined || key === '__proto__') continue
    const current = target[key]
    if (isPlainObject(value) && isPlainObject(current)) merge(current, value)
    else target[key] = value
  }
}

/**
Lays a configuration over the one read from the environment: what it leaves out keeps its value.
The configuration object itself is updated, as it is the one every module imports.
*/
export function configure(custom: CustomConfig) {
  merge(ConfigDefault, custom)
}
