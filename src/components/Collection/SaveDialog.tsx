import { type Component, createSignal, Show, untrack } from 'solid-js'

import IconAdd from '@/components/Icons/IconAdd'
import CodeEditor from '@/components/common/CodeEditor'
import createSerialQueue from '@/components/common/functions/createSerialQueue'
import isValidInsertDocument from '@/utils/validations/isValidInsertDocument'

const SaveDialog: Component<{
  title: string
  label: string
  template: string
  message?: string
  handleSave: (doc: string, dialogRef: HTMLDialogElement) => Promise<void>
}> = (props) => {
  let dialogRef!: HTMLDialogElement
  const template = untrack(() => props.template)
  const [code, setCode] = createSignal(template)
  const [isCodeValid, setIsCodeValid] = createSignal(true)
  const validations = createSerialQueue()

  const handleSave = async () => {
    await validations.idle()
    if (isCodeValid()) {
      await props.handleSave(code(), dialogRef)
    }
  }

  return (
    <div>
      <button class={`btn bg-green-500 py-0.5 btn-sm`} onClick={() => {
        dialogRef.showModal()
        // Reset
        setCode(template)
      }}>
        <IconAdd />

        {props.label}
      </button>

      <dialog class="modal" ref={dialogRef}>
        <div class="modal-box">
          <h3 class="text-lg font-bold">{props.title}</h3>

          <form onSubmit={(event) => event.preventDefault()  /* Disable page reload after submit */}>
            <Show when={props.message}>
              <p class="py-2 text-sm">{props.message}</p>
            </Show>

            <div class="py-2">
              <CodeEditor
                value={code()}
                readOnly={false}
                onChange={(newCode) => {
                  setCode(newCode)
                  validations.add(async () => setIsCodeValid(!(await isValidInsertDocument(newCode)).error))
                }}
                onSave={handleSave}
              />
            </div>

            <div class="modal-action items-center">
              <span class="mr-auto text-xs opacity-60">Ctrl+Enter saves</span>

              <button class="btn" type="button" onClick={() => dialogRef.close()}>Cancel</button>

              <button
                class="btn bg-green-500 py-0.5"
                type="submit"
                disabled={!isCodeValid()}
                onClick={handleSave}
              >
                Save
              </button>
            </div>
          </form>
        </div>

        <form class="modal-backdrop" method="dialog">
          <button>Close</button>
        </form>
      </dialog>
    </div>
  )
}

export default SaveDialog
