import { createSignal, Show, type Component } from 'solid-js'

import IconAdd from '@/components/Icons/IconAdd'

const CreateForm: Component<{
  entity: string
  isValidInput: (input: string) => { error?: string }
  onButtonClick: (input: string) => Promise<unknown>
}> = (props) => {
  const [input, setInput] = createSignal('')
  const [invalidMessage, setInvalidMessage] = createSignal<string>()

  return (
    <form class="flex flex-wrap justify-end gap-1">
      <input
        class={`input min-w-40 flex-1${invalidMessage() ? ' input-error' : ''}`}
        type="text"
        placeholder={`${props.entity} Name`}
        aria-label={`${props.entity} Name`}
        aria-invalid={invalidMessage() ? 'true' : undefined}
        value={input()}
        onInput={(event) => {
          // `input()` returns the new value only after the next flush
          const value = event.currentTarget.value.trim()
          setInput(value)
          setInvalidMessage(value.length > 0 ? props.isValidInput(value).error : undefined)
        }}
      />

      <button
        class="btn bg-blue-700 text-white"
        type="submit"
        onClick={async (e) => {
          e.preventDefault()
          await props.onButtonClick(input())
          setInput('')  // Reset value
        }}
        disabled={!input() || !!invalidMessage()}
      >
        <IconAdd />

        Create {props.entity}
      </button>

      <Show when={invalidMessage()}>
        <p class="w-full text-right text-xs font-normal text-error" role="alert">{invalidMessage()}</p>
      </Show>
    </form>
  )
}

export default CreateForm
