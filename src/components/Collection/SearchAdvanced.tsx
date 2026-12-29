import { createSignal, type Component } from 'solid-js'
import { navigate } from 'vike-lite/client/router'

import CodeEditor from '@/components/common/CodeEditor'
import createSerialQueue from '@/components/common/functions/createSerialQueue'
import IconSearch from '@/components/Icons/IconSearch'
import isValidQuery from '@/utils/validations/isValidQuery'
import isValidProjection from '@/utils/validations/isValidProjection'
import { isValidAggregation } from '@/utils/validations/isValidAggregation'

const EMPTY_OBJECT_TEMPLATE = `{
  
}`

const SearchAdvanced: Component<{ data: DataCollection }> = (props) => {
  const [codeQuery, setCodeQuery] = createSignal(() => props.data.queryParameters.query || EMPTY_OBJECT_TEMPLATE)
  const [codeProjection, setCodeProjection] = createSignal(() => props.data.queryParameters.projection || EMPTY_OBJECT_TEMPLATE)
  const [checkboxAggregate, setCheckboxAggregate] = createSignal(() => props.data.queryParameters.aggregate === 'true')
  const [isCodeQueryValid, setIsCodeQueryValid] = createSignal(true)
  const [isCodeProjectionValid, setIsCodeProjectionValid] = createSignal(true)
  const validations = createSerialQueue()

  const handleSave = async () => {
    await validations.idle()
    if (isCodeQueryValid() && isCodeProjectionValid()) {
      const queryStr: string[] = []

      const qVal = codeQuery()
      // Remove all spaces, tabs, and newlines for a safe check
      const cleanQuery = qVal.replaceAll(/\s+/g, '')

      // Adds the query only if it is not empty, not {} and not [] (for aggregations)
      if (cleanQuery !== '' && cleanQuery !== '{}' && cleanQuery !== '[]') {
        queryStr.push(`query=${encodeURIComponent(qVal)}`)
      }

      const pVal = codeProjection()
      // Remove all spaces, tabs, and newlines for a safe check
      const cleanProjection = pVal.replaceAll(/\s+/g, '')

      // Adds the projection only if it is not empty and not {}
      if (cleanProjection !== '' && cleanProjection !== '{}') {
        queryStr.push(`projection=${encodeURIComponent(pVal)}`)
      }

      if (checkboxAggregate()) {
        queryStr.push('aggregate=true')
      }

      const queryString = queryStr.length > 0 ? `?${queryStr.join('&')}` : ''

      await navigate(`/db/${props.data.selectedDatabase}/${props.data.selectedCollection}${queryString}`)
    }
  }

  return (
    <div>
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label class="label">
            <span><b>Query</b></span>
          </label>

          <CodeEditor
            value={codeQuery()}
            readOnly={false}
            onChange={(newCode) => {
              setCodeQuery(newCode)
              // Remove all spaces, tabs, and newlines for a safe check
              const cleanQuery = newCode.replaceAll(/\s+/g, '')
              // eslint-disable-next-line unicorn/prefer-simple-condition-first
              if (cleanQuery !== '' && cleanQuery !== '{}' && !(checkboxAggregate() && cleanQuery === '[]')) {
                const validate = checkboxAggregate() ? isValidAggregation : isValidQuery
                validations.add(async () => setIsCodeQueryValid(!(await validate(newCode)).error))
              }
            }}
            onSave={handleSave}
          />
        </div>

        <div>
          <label class="label">
            <span><b>Projection</b></span>
          </label>

          <CodeEditor
            value={codeProjection()}
            readOnly={false}
            onChange={(newCode) => {
              setCodeProjection(newCode)
              // Remove all spaces, tabs, and newlines for a safe check
              const cleanProjection = newCode.replaceAll(/\s+/g, '')
              if (cleanProjection !== '' && cleanProjection !== '{}') {
                validations.add(async () => setIsCodeProjectionValid(!(await isValidProjection(newCode)).error))
              }
            }}
            onSave={handleSave}
          />
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-4">
        <fieldset class="fieldset rounded-box border border-base-300 bg-base-100 p-4">
          <label class="label">
            <input class="checkbox" type="checkbox" checked={checkboxAggregate()} onChange={(e) => setCheckboxAggregate(e.target.checked)} />

            Aggregate query
          </label>
        </fieldset>

        <button
          class="btn bg-blue-500"
          disabled={!isCodeQueryValid() || !isCodeProjectionValid()}
          onClick={handleSave}
        >
          <IconSearch />

          Find
        </button>
      </div>
    </div>
  )
}

export default SearchAdvanced
