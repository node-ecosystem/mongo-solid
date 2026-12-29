export const readText = async (chunks: AsyncIterable<Uint8Array>) => {
  const decoder = new TextDecoder()
  let text = ''
  for await (const chunk of chunks) text += decoder.decode(chunk, { stream: true })
  return text
}
