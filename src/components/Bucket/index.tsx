import type { JSX } from '@solidjs/web'
import { type Component, createSignal, For, Show } from 'solid-js'
import { reload } from 'vike-lite/client/router'
import { useData } from 'vike-lite-solid'

import JsonViewer from '@/components/Collection/JsonViewer'
import apiCall from '@/components/common/functions/apiCall'
import DeleteDialog from '@/components/common/DeleteDialog'
import IconImport from '@/components/Icons/IconImport'
import { withBase } from '@/utils/withBase'

const BucketPage: Component<DataBucket> = () => {
  const [data, setData] = useData<DataBucket>()
  const [isUploading, setIsUploading] = createSignal(false)

  const canDelete = () => !data.options.readOnly && !data.options.noDelete

  const getDownloadHref = (id: string) => withBase(`/api/gridfsDownload?${new URLSearchParams({
    database: data.selectedDatabase,
    bucket: data.bucketName,
    id
  })}`)

  const getPageHref = (page: number) => withBase(`/gridfs/${encodeURIComponent(data.selectedDatabase)}/${encodeURIComponent(data.bucketName)}?page=${page}`)

  const reloadWithSuccess = async (message: string) => {
    await reload()
    setData((draft) => {
      draft.success = message
    })
  }

  const handleUpload: JSX.EventHandler<HTMLFormElement, SubmitEvent> = async (event) => {
    event.preventDefault()
    // `currentTarget` is gone after the first `await`
    const form = event.currentTarget
    const formData = new FormData(form)
    formData.append('database', data.selectedDatabase)
    formData.append('bucket', data.bucketName)

    setIsUploading(true)
    // Let the browser set the correct Content-Type for multipart/form-data
    const response = await apiCall('/api/gridfsUpload', formData, setData, undefined, false)
    setIsUploading(false)
    if (response) {
      form.reset()
      await reloadWithSuccess(`File "${response.filename}" uploaded!`)
    }
  }

  const handleDelete = async (file: BucketFile) => {
    const response = await apiCall(
      '/api/gridfsDelete',
      { database: data.selectedDatabase, bucket: data.bucketName, id: file.id },
      setData
    )
    if (response) await reloadWithSuccess(`File "${file.filename}" deleted!`)
  }

  return (
    <div>
      <h1 class="py-2 text-2xl wrap-anywhere">Viewing Bucket: <b>{data.bucketName}</b></h1>

      <Show when={!data.options.readOnly}>
        <form class="my-2 flex flex-wrap gap-2" onSubmit={handleUpload}>
          <input class="file-input file-input-sm" type="file" name="file" aria-label="File to upload" required />

          <button class="btn bg-yellow-600 whitespace-nowrap btn-sm" type="submit" disabled={isUploading()}>
            <IconImport />

            {isUploading() ? 'Uploading…' : 'Upload'}
          </button>
        </form>
      </Show>

      <Show
        when={data.files.length > 0}
        fallback={<p class="my-2 rounded-box border border-base-300 p-6 text-center text-base-content/60">This bucket has no files.</p>}
      >
        <div class="my-2 overflow-x-auto rounded-box border border-base-300">
          <table class="table table-zebra">
            <thead>
              <tr>
                <th>Filename</th>
                <th>Size</th>
                <th>Uploaded</th>
                <th>Content type</th>
                <th>Metadata</th>
                <Show when={canDelete()}>
                  <th />
                </Show>
              </tr>
            </thead>

            <tbody>
              <For each={data.files}>
                {(file) => (
                  <tr>
                    <td class="wrap-anywhere">
                      {/* Answered by the server: `external` keeps the router from taking it for a page */}
                      <a class="link" href={getDownloadHref(file.id)} rel="external" title="Download">{file.filename || '(no name)'}</a>
                    </td>
                    <td class="whitespace-nowrap">{file.size}</td>
                    <td class="whitespace-nowrap">{file.uploadDate}</td>
                    <td>{file.contentType}</td>
                    <td>
                      <Show when={file.metadata}>
                        <JsonViewer value={file.metadata} />
                      </Show>
                    </td>
                    <Show when={canDelete()}>
                      <td class="p-0.5">
                        <DeleteDialog
                          title="Delete File"
                          message="Are you sure you want to delete this file?"
                          value={file.filename}
                          handleDelete={() => handleDelete(file)}
                        />
                      </td>
                    </Show>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </Show>

      <Show when={data.pages > 1}>
        <nav class="join flex justify-center p-1.5" aria-label="Pages">
          <Show when={data.page > 1}>
            <a class="btn join-item btn-sm" href={getPageHref(data.page - 1)}>‹ Previous</a>
          </Show>

          <span class="btn pointer-events-none join-item btn-sm">Page {data.page} of {data.pages}</span>

          <Show when={data.page < data.pages}>
            <a class="btn join-item btn-sm" href={getPageHref(data.page + 1)}>Next ›</a>
          </Show>
        </nav>
      </Show>

      <p class="px-2 text-sm text-base-content/60">{data.count} file(s) in this bucket.</p>
    </div>
  )
}

export default BucketPage
