# Usage

- [Finding documents](#finding-documents)
- [Editing documents](#editing-documents)
- [Indexes](#indexes)
- [Exporting and importing](#exporting-and-importing)
- [GridFS](#gridfs)
- [Limitations](#limitations)

## Finding documents

A collection page shows its documents ten at a time. The search, the sort order and the page are kept in the address of the page, so a search can be bookmarked or shared.

### Simple search

Fill in a field name, a value and the type of the value:

| Type | The value is read as |
| - | - |
| ObjectId | The 24 hexadecimal characters of an ObjectId, or `ObjectId("...")`. |
| UUID | A UUID, with or without dashes. |
| Number | A number. |
| String | Text, as typed. |
| Boolean | `true` in any case; anything else is false. |
| Regex | A regular expression, matched ignoring case. |
| JSON | A JSON value, for example `{"city": "Rome"}` to match an embedded document. |

### Advanced search

The advanced search takes the two arguments of [`find()`](https://www.mongodb.com/docs/manual/reference/method/db.collection.find/):

- **Query** selects the documents, for example `{ age: { $gte: 18 }, name: /^a/i }`.
- **Projection** selects the fields to return, for example `{ name: 1, age: 1 }`.

Both are checked while typing, and the search is refused until they are valid:

- A query accepts the comparison, logical, element, array, text and geospatial query operators. An operator that is not known is refused.
- Besides plain values, a query accepts `ObjectId()`, `ISODate()`, `NumberLong()`, `NumberInt()`, `NumberDecimal()` and regular expressions such as `/^a/i`. To search for a UUID, use the simple search.
- A projection cannot mix included and excluded fields, apart from excluding `_id`. It accepts `$slice`, `$elemMatch` and `$meta`.

### Aggregation

Tick **Aggregate query** to give an [aggregation pipeline](https://www.mongodb.com/docs/manual/core/aggregation-pipeline/) instead of a query:

```js
[
  { $match: { status: 'active' } },
  { $group: { _id: '$city', total: { $sum: 1 } } }
]
```

The pipeline is checked while typing: each stage must be a known stage, and a `$match` follows the rules of a query. The results are sorted and paged like any other search. Rows without an `_id`, as `$group` can produce, are listed but cannot be opened.

### Sorting

Click a column header to sort by it: once for ascending, twice for descending, a third time to stop sorting by it. Several columns can be sorted at once.

## Editing documents

Click a row to open its document, or use **New Document** on the collection page.

- `Ctrl+Enter`, or `Cmd+Enter`, saves.
- `Tab` and `Shift+Tab` indent by two spaces.
- The text is checked while typing. A document must be an object, its field names cannot be empty, and update operators such as `$set` are refused.
- The `_id` of a stored document cannot be changed: saving keeps the stored one.

### Syntax

Documents are written like in the MongoDB shell, which is looser than JSON: field names may be unquoted, strings may use single or double quotes, and trailing commas and comments are allowed.

Documents are parsed, not executed. Values, the constructors below and simple expressions are accepted; any other JavaScript is refused.

### BSON types

| Type | Written as |
| - | - |
| ObjectId | `ObjectId()` for a new one, `ObjectId("4fb1299686a989240b000001")` |
| Date | `ISODate()` for now, `ISODate("2012-05-14T16:20:09.314Z")`, `new Date()` |
| UUID | `UUID()` for a random one, `UUID("dee11d4e-63c6-4d90-983c-5c9f1e79e96c")`, with or without dashes |
| 32-bit integer | `NumberInt(5)`, or a plain whole number such as `5` |
| 64-bit integer | `NumberLong("9007199254740993")` |
| Double | A plain number with decimals, such as `4.4` |
| Decimal128 | `NumberDecimal("0.1")` |
| Timestamp | `Timestamp()` for zero, `Timestamp(100, 1)` for the time in seconds and the increment |
| Binary | `BinData(0, "dGVzdA==")`: the subtype, then the data in Base64 |
| Regular expression | `/^hello/i` or `RegExp("^hello", "i")` |
| DBRef | `DBRef("collection", "4fb1299686a989240b000001")`, with the database as an optional third argument |
| Code | `Code("function() { return 1 }")`: the code as text, with an optional scope as second argument |
| MinKey, MaxKey | `MinKey()`, `MaxKey()` |
| Symbol | `Symbol("test")` |

A stored document is shown with the same constructors. Some are spelled differently from the table, such as `Long('5')`, `Decimal128('0.1')` and `Timestamp({ t: 100, i: 1 })`; these forms are accepted as well.

Two forms that mongo-express accepted are refused: a function passed to `Code()`, and a date passed to `Timestamp()`.

### Example

```js
{
  _id: ObjectId(),
  dates: {
    created: ISODate("2012-05-14T16:20:09.314Z"),
    updated: ISODate()
  },
  photo: "data:image/jpeg;base64,/9j/4...",
  active: true,
  name: "hello world!",
  numbers: [123, 4.4, -12345.765, NumberLong("9007199254740993"), NumberDecimal("0.1")],
  uuid: UUID("dee11d4e-63c6-4d90-983c-5c9f1e79e96c"),
  reference: DBRef("collection", "4fb1299686a989240b000001"),
  ts: Timestamp(100, 1),
  pattern: /^hello/i,
  min: MinKey(),
  max: MaxKey(),
  code: Code("function() { return 1 }"),
  symbol: Symbol("test")
}
```

In the document list, a text starting with `data:image`, `data:audio` or `data:video` is shown as the picture or the player, nested objects and arrays are collapsed, and long texts are shortened until clicked.

## Indexes

**New Index** on the collection page takes the key of the index: a document naming the fields, with `1` for ascending and `-1` for descending, such as `{ name: 1, age: -1 }`.

The existing indexes and their sizes are listed below the collection statistics, with a button to drop each. They are shown only with [admin access](CONFIGURATION.md#connection).

## Exporting and importing

### Export

The collection page exports in three formats. The database page has a JSON export for each collection.

| Format | Content |
| - | - |
| JSON | A single array of documents. |
| NDJSON | One document per line. It is what `mongoexport` writes and `mongoimport` reads by default. |
| CSV | One row per document. Nested fields become columns named with dots, such as `address.city`, and an array stays in one cell. |

An export contains every document of the current search, not only the page shown, in the order and with the projection of the search. Without a search it contains the whole collection.

BSON types are written as [Extended JSON](https://www.mongodb.com/docs/manual/reference/mongodb-extended-json/), for example `{"$oid": "4fb1299686a989240b000001"}`, so that an import restores them.

### Import

**Import** reads a `.json`, `.ndjson`, `.jsonl` or `.csv` file and adds its documents to the collection. The layout of a JSON file is detected: an array, on one line or several, or one document per line.

- A file that cannot be read inserts nothing.
- The import stops at the first document MongoDB refuses, such as one whose `_id` already exists. The documents before it stay inserted.

### What a round trip does not preserve

- **Number types.** A 64-bit integer, or a double without decimals, comes back as a 32-bit integer when it fits.
- **Large integers.** A 64-bit integer above 9007199254740992 loses its last digits.
- **Texts that read as something else, in CSV only.** A text such as `42`, `true`, `null` or `{"a": 1}` comes back as that number, boolean, null or object.

Dates, ObjectIds, UUIDs, binary data, Decimal128 and the other types above come back unchanged.

## GridFS

[GridFS](https://www.mongodb.com/docs/manual/core/gridfs/) stores files in a bucket made of two collections, `<bucket>.files` and `<bucket>.chunks`. Set [`ME_CONFIG_SITE_GRIDFS_ENABLED=true`](CONFIGURATION.md#gridfs) to manage the files: the page of a database then lists its buckets.

The page of a bucket lists its files by name, ten at a time, with their size, upload date, content type and metadata.

- **Upload** adds one file, and keeps its content type in `metadata.contentType`. A file of the same name is not replaced: both are kept. The server holds the file in memory while receiving it, so it needs that much to spare.
- Click a filename to download it. It is always saved, never opened in the application.
- The delete button removes the file and its chunks.

Buckets cannot be created, renamed or deleted here. To start one, create the collections `<bucket>.files` and `<bucket>.chunks`.

## Limitations

- A document needs an `_id` to be opened, edited or deleted from the list.
- A document is found again by its `_id` as shown in the list. An ObjectId, a UUID, a number and a text all work, except a text that reads as a number, such as `"42"`, or as the 24 hexadecimal characters of an ObjectId: it is taken for that number or ObjectId and the document is not found.
- Binary data other than a UUID is shown as raw text in the list.
- The page size is fixed at ten documents.
- [Read-only, no-delete and no-export](CONFIGURATION.md#restrictions) are set for the whole application, not per user.
