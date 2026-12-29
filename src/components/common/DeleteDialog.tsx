import { type Component, createSignal, Show } from 'solid-js'

import IconDelete from '@/components/Icons/IconDelete'

const DeleteDialog: Component<{
  title: string
  message: string
  value?: string
  label?: string
  fullWidth?: boolean
  enableInput?: boolean
  // Show only the icon of the button on small screens
  compact?: boolean
  handleDelete: () => Promise<unknown>
}> = (props) => {
  let dialogRef!: HTMLDialogElement
  const [input, setInput] = createSignal('')

  return (
    <div>
      <button
        class={`btn btn-sm${props.fullWidth ? ' w-full' : ''} bg-red-700 py-0.5 whitespace-nowrap text-white`}
        title={props.title}
        aria-label={props.label ?? props.title}
        onClick={() => {
          dialogRef.showModal()
          // Reset
          setInput('')
        }}
      >
        <IconDelete />

        <Show when={props.label}>
          <span class={props.compact ? 'hidden sm:inline' : undefined}>{props.label}</span>
        </Show>
      </button>

      <dialog class="modal" ref={dialogRef}>
        <div class="modal-box">
          <h3 class="text-lg font-bold wrap-anywhere">{props.title} {props.value && <b>"{props.value}"</b>}</h3>

          <form onSubmit={(event) => event.preventDefault()  /* Disable page reload after submit */}>
            <p class="py-3 text-sm">{props.message}</p>

            <Show when={props.enableInput}>
              <input
                class="input w-full"
                type="text"
                placeholder={`Type "${props.value}"`}
                aria-label={`Type "${props.value}" to confirm`}
                value={input()}
                onInput={(event) => setInput(event.currentTarget.value.trim())}
              />
            </Show>

            {/* Cancel comes first: it takes the focus when the dialog opens, so that Enter does not delete */}
            <div class="modal-action">
              <button class="btn" type="button" onClick={() => dialogRef.close()}>Cancel</button>

              <button
                class="btn bg-red-700 py-0.5 text-white"
                type="submit"
                disabled={props.enableInput ? input() !== props.value : false}
                onClick={async () => {
                  await props.handleDelete()
                  dialogRef.close()
                }}
              >
                Delete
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

export default DeleteDialog
