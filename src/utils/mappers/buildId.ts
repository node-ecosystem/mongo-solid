import { Binary, ObjectId } from 'mongodb'

export default function buildId(_id: string | number, sub_type: number | undefined) {
  // Case 1 : ObjectId
  try {
    return ObjectId.createFromHexString(_id as string)
  } catch {
    // Case 2 : BinaryID (only subtype 4)
    if (sub_type === Binary.SUBTYPE_UUID) return new Binary(Buffer.from((_id as string).replaceAll('-', ''), 'hex'), sub_type)
    // Case 3 : number. The id comes from the document list, where a number is always written
    // the way JS prints it: a text that differs from it ("1e3", "007", " 5") is a string id
    // Case 4 : the string is the id itself
    const number = Number(_id)
    return !Number.isNaN(number) && String(number) === String(_id) ? number : _id
  }
}
