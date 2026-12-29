import { BSON } from 'mongodb'

/**
Canonical Extended JSON of a value, i.e. what the driver would send to MongoDB.

Values returned by `toBSON` are not `instanceof` the BSON classes exported by `mongodb` (the
driver recognises them by `_bsontype`), so they cannot be compared with `deepEqual` directly.
Comparing the canonical form also keeps number types apart (Int32 vs Double vs Long).
*/
export const canonical = (value: unknown) => BSON.EJSON.serialize(value, { relaxed: false })
