/**
 * Shared API error formatting.
 *
 * DRF throttling returns HTTP 429 with a `detail` string such as
 * "Request was throttled. Expected available in 42 seconds." Turn that into
 * plain language for both inline error states and toasts.
 */

const THROTTLE_WAIT = /available in\s+(\d+(?:\.\d+)?)\s*(second|minute|hour)s?/i

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null
  return value as Record<string, unknown>
}

function firstString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function flattenMessage(value: unknown, depth = 0): string | null {
  if (depth > 3) return null

  const direct = firstString(value)
  if (direct) return direct

  const record = asRecord(value)
  if (!record) return null

  // DRF puts top-level errors in `detail` or `message`; field errors are
  // arrays of strings under the field name.
  for (const key of ['detail', 'message', 'non_field_errors']) {
    const message = flattenMessage(record[key], depth + 1)
    if (message) return message
  }
  for (const nested of Object.values(record)) {
    const message = flattenMessage(nested, depth + 1)
    if (message) return message
  }
  return null
}

export function isRateLimitError(error: unknown): boolean {
  const response = asRecord(asRecord(error)?.response)
  return Number(response?.status) === 429
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  const response = asRecord(asRecord(error)?.response)
  const raw = flattenMessage(response?.data)

  if (Number(response?.status) === 429) {
    const match = raw?.match(THROTTLE_WAIT)
    if (match) {
      const amount = Number(match[1])
      const unit = match[2].toLowerCase()
      const label = `${amount} ${unit}${amount === 1 ? '' : 's'}`
      return `Too many requests. Please wait ${label} and try again.`
    }
    return 'Too many requests. Please wait a moment and try again.'
  }

  return raw ?? fallback
}
