/**
 * A Google service-account key, however the host let it through.
 *
 * The value is JSON with real newlines in the private key. A host whose environment box holds one
 * line mangles it, so base64 of the same JSON is accepted too: the value is read as JSON when it
 * starts with a brace, and decoded from base64 otherwise. Nothing is guessed and nothing is
 * defaulted: a value that is neither throws, and the caller reports the feed as not connected.
 */
export function saJsonOf(raw) {
  if (!raw) return null
  const text = String(raw).trim()
  if (text.startsWith('{')) return JSON.parse(text)
  return JSON.parse(Buffer.from(text, 'base64').toString('utf8'))
}
