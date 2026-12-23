export class ApiError extends Error {
  constructor(status, details) {
    super(details?.code ?? 'server')
    Object.assign(this, { status, code: this.message, details })
  }
}

// Status 0 means that the request never reached the server.
export async function api(path, { method = 'GET', body, csv, part } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      ...(part && { headers: { 'Content-Type': 'application/octet-stream' }, body: part }),
      ...(csv && { headers: { 'Content-Type': 'text/csv' }, body: csv }),
    })
  } catch {
    throw new ApiError(0, { code: 'offline' })
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.error)
  return data
}
