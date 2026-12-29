import parse from '@mongodb-js/shell-bson-parser'

/**
Parses a string in MongoDB shell syntax, e.g. `{ _id: ObjectId('...') }`, into BSON values.
Parsing runs in a worker, hence the Promise.
*/
export default function toBSON(input: string) {
  return parse(input, { mode: 'loose' })
}
