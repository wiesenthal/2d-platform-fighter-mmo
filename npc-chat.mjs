const endpoint = 'http://127.0.0.1:11434/api'
const preferred = 'qwen3.5:9b'

// Auto-detection only selects a downloaded local model. Never install weights
// or send player messages to a cloud service on a new host.
export async function detectChatModel() {
  if (process.env.NPC_AI === 'off') return ''
  if (process.env.OLLAMA_MODEL) return process.env.OLLAMA_MODEL
  try {
    const response = await fetch(endpoint + '/tags', { signal: AbortSignal.timeout(1500) })
    if (!response.ok) return ''
    const { models } = await response.json()
    return models.some((m) => m.name === preferred && !m.remote_host && !m.remote_model) ? preferred : ''
  } catch {
    return ''
  }
}

let pending = 0
export async function localChat(model, messages) {
  if (pending >= 4) return ''
  pending++
  try {
    const response = await fetch(endpoint + '/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        think: false,
        keep_alive: '15m',
        options: { num_ctx: 4096, num_predict: 130, temperature: 0.68, repeat_penalty: 1.08 },
      }),
    })
    if (!response.ok) return ''
    const { message } = await response.json()
    return message?.content?.trim() || ''
  } catch {
    return ''
  } finally {
    pending--
  }
}
