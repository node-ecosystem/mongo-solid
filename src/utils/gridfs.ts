// A GridFS bucket is a pair of collections, `<name>.files` and `<name>.chunks`
export const getBuckets = (collections: string[]) => {
  const names = new Set(collections)
  return collections
    .filter((name) => name.endsWith('.files'))
    .map((name) => name.slice(0, -'.files'.length))
    .filter((bucket) => names.has(`${bucket}.chunks`))
}
