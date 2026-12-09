const KEY = 'qols.ownerToken'

/** Anonymous per-browser identity used to scope saved projects. */
export function ownerToken(): string {
  let token = localStorage.getItem(KEY)
  if (!token) {
    token = crypto.randomUUID() + crypto.randomUUID()
    localStorage.setItem(KEY, token)
  }
  return token
}
