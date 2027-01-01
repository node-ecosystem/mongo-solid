import { For, Show, type Component } from 'solid-js'

import IconVisibility from '@/components/Icons/IconVisibility'
import { getBuckets } from '@/utils/gridfs'
import { withBase } from '@/utils/withBase'

const ShowBuckets: Component<{ data: DataDB }> = (props) => {
  // Follows the collections: a bucket goes away with one of its two
  const buckets = () => getBuckets([...props.data.collections])

  const getBucketHref = (bucket: string) => withBase(`/gridfs/${encodeURIComponent(props.data.selectedDatabase)}/${encodeURIComponent(bucket)}`)

  return (
    <Show when={buckets().length > 0}>
      <div class="my-2 rounded-box border border-base-300">
        <h2 class="px-3 pt-2 font-extrabold text-base-content/60">GridFS Buckets</h2>

        <table class="table">
          <tbody>
            <For each={buckets()}>
              {(bucket) => (
                <tr>
                  <td class="p-0.5">
                    <a class="btn w-full bg-green-600 whitespace-nowrap btn-sm" href={getBucketHref(bucket)} aria-label={`View bucket ${bucket}`}>
                      <IconVisibility />

                      <span class="hidden sm:inline">View</span>
                    </a>
                  </td>

                  <td class="w-full p-0.5">
                    <a class="btn h-auto min-h-8 w-full py-1 wrap-anywhere" href={getBucketHref(bucket)}>
                      <h6>{bucket}</h6>
                    </a>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </Show>
  )
}

export default ShowBuckets
