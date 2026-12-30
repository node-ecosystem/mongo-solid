import { withBase } from '@/utils/withBase'

// The browser cannot tell where the application is mounted: the server says it before any script runs
const BASE_URL_SCRIPT = `globalThis.__MONGO_SOLID_BASE_URL__=${JSON.stringify(import.meta.env.BASE_URL).replaceAll('<', String.raw`\u003c`)}`

// Default <head> (can be overridden by pages)
export function Head() {
  return (
    <>
      <script innerHTML={BASE_URL_SCRIPT} />
      <link rel="manifest" href={withBase('/manifest.webmanifest')} />
      <link rel="shortcut icon" type="image/ico" href={withBase('/favicon.ico')} />
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>Mongo Solid</title>
    </>
  )
}
