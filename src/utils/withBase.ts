/**
Where the application is served from: `''` at the root, `'/mongo-solid'` under a base URL.

Vite knows it when developing. A build reads it when it runs, as the same build is mounted
anywhere: see `mountableBuild()` in `vite.config.ts`.
*/
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/**
The URL of a path of the application, for what the router does not take care of: `href`,
`fetch()` and `window.open()`. `navigate()` adds the base by itself.
*/
export const withBase = (path: string) => BASE + path
