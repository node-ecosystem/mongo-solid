import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import getTopLevelEntries from '@/components/common/functions/getTopLevelEntries'

describe('getTopLevelEntries', () => {
  const text = [
    '{',
    '  _id: ObjectId(\'4fb1299686a989240b000001\'),',
    '  meta: {',
    '    tags: [',
    '      \'a\'',
    '    ]',
    '  },',
    '  "quoted key": 1',
    '}'
  ].join('\n')

  it('splits a document into its top-level properties', () => {
    const entries = getTopLevelEntries(text)!

    assert.deepEqual(entries.map(({ key, startLine, endLine }) => ({ key, startLine, endLine })), [
      { key: '_id', startLine: 1, endLine: 1 },
      { key: 'meta', startLine: 2, endLine: 6 },
      { key: 'quoted key', startLine: 7, endLine: 7 }
    ])
  })

  it('keeps a nested block whole', () => {
    const [, meta] = getTopLevelEntries(text)!

    assert.equal(meta.text, '  meta: {\n    tags: [\n      \'a\'\n    ]\n  },')
  })

  it('returns no entries for an empty document', () => {
    assert.deepEqual(getTopLevelEntries('{\n}'), [])
  })

  for (const [reason, unbalanced] of [
    ['a missing closing brace', '{\n  name: 1'],
    ['an unclosed nested block', '{\n  meta: {\n    views: 1\n}']
  ]) {
    it(`returns null for ${reason}`, () => {
      assert.equal(getTopLevelEntries(unbalanced), null)
    })
  }
})
