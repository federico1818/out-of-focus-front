export type SocketResponse<TData = unknown> =
    | { ok: true; data: TData }
    | { ok: false; error: string }
