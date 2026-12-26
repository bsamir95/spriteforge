// Provider responses are external bytes even when a trusted startup config
// chose their endpoint. Bound declared and streamed lengths before allocating
// the complete body or decoding JSON/image data; never depend on Content-Length.
const failure = message => Object.assign(new Error(message), { code: 'PROVIDER_ERROR' })
function cancelBody(body) {
  // Cancellation is opportunistic; the caller's abort/deadline still governs
  // transport cleanup. Do not wait on a provider-controlled cancellation.
  try { void body?.cancel?.().catch(() => {}) } catch {}
}
export async function readProviderBody(response, maxBytes, label = 'Provider') {
  const declared = response.headers?.get('content-length'), body = response.body
  if (declared && (!/^[0-9]+$/.test(declared) || Number(declared) > maxBytes)) {
    cancelBody(body)
    throw failure(label + ' response exceeded the size limit')
  }
  if (!body || typeof body.getReader !== 'function') throw failure(label + ' response was empty')
  const reader = body.getReader(), chunks = []
  let size = 0
  try {
    for (;;) {
      let part
      try { part = await reader.read() }
      catch { throw failure(label + ' response stream failed') }
      const { value, done } = part
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        try { void reader.cancel().catch(() => {}) } catch {}
        throw failure(label + ' response exceeded the size limit')
      }
      chunks.push(Buffer.from(value))
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks, size)
}
export async function readProviderJson(response, maxBytes, label = 'Provider') {
  const bytes = await readProviderBody(response, maxBytes, label)
  try { return JSON.parse(bytes.toString('utf8')) }
  catch { throw failure(label + ' did not return valid JSON') }
}
