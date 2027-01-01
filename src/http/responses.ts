// Small helpers shared by every route handler.
export const parse = (request: Request) => new URL(request.url).searchParams

export function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

export function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
