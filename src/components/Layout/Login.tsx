import { type Component, createSignal, Show } from 'solid-js'

import IconMongo from '@/components/Icons/IconMongo'

const Login: Component<{
  // Resolves with what went wrong, or with nothing once logged in
  login: (password: string) => Promise<string | undefined>
}> = (props) => {
  let inputRef!: HTMLInputElement
  const [error, setError] = createSignal<string>()
  const [isPending, setIsPending] = createSignal(false)

  return (
    <main class="flex min-h-screen items-center justify-center p-4">
      <form
        class="w-full max-w-sm rounded-box border border-base-300 bg-base-200 p-6 shadow-lg"
        onSubmit={async (event) => {
          event.preventDefault()
          setIsPending(true)
          const message = await props.login(inputRef.value)
          setIsPending(false)
          setError(message)
          if (message) inputRef.select()
        }}
      >
        <h1 class="mb-4 flex items-center gap-2 text-xl font-bold">
          <IconMongo />

          Mongo Solid
        </h1>

        <label class="mb-1 block text-sm" for="login-password">Password</label>

        <input
          id="login-password"
          class="input w-full"
          type="password"
          autocomplete="current-password"
          autofocus
          required
          aria-invalid={error() ? 'true' : undefined}
          ref={inputRef}
          onInput={() => setError(undefined)}
        />

        <Show when={error()}>
          <p class="mt-2 text-sm text-error" role="alert">{error()}</p>
        </Show>

        <button class="btn mt-4 w-full bg-blue-700 text-white" type="submit" disabled={isPending()}>
          Sign in
        </button>
      </form>
    </main>
  )
}

export default Login
