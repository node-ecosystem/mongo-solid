export type DatabaseLists = {
  whitelist?: string[]
  blacklist?: string[]
}

// An empty whitelist is no whitelist
export const isHiddenDatabase = ({ whitelist, blacklist }: DatabaseLists, dbName: string): boolean => {
  return (!!whitelist?.length && !whitelist.includes(dbName)) || !!blacklist?.includes(dbName)
}

// Where each stage that can reach another database names it
const STAGE_TARGETS: { [stage: string]: (value: any) => any } = {
  $out: (value) => value,
  $merge: (value) => value?.into,
  $lookup: (value) => value?.from,
  $graphLookup: (value) => value?.from,
  $unionWith: (value) => value
}

/**
Whether a stage of a pipeline, or of a pipeline nested in it, reads or writes a hidden database.
*/
export const reachesHiddenDatabase = (pipeline: unknown, lists: DatabaseLists): boolean => {
  if (typeof pipeline !== 'object' || pipeline === null) return false
  return Object.entries(pipeline).some(([key, value]) => {
    const database = Object.hasOwn(STAGE_TARGETS, key) ? STAGE_TARGETS[key](value)?.db : undefined
    return (typeof database === 'string' && isHiddenDatabase(lists, database)) || reachesHiddenDatabase(value, lists)
  })
}
