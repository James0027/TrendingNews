import { $fetch } from "ofetch"
import { AsyncLocalStorage } from 'node:async_hooks'

export const requestSignal = new AsyncLocalStorage<AbortSignal>()

export const myFetch = $fetch.create({
  headers: {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  },
  timeout: 8000,
  retry: 1,
  onRequest({ options }) {
    const deadline = requestSignal.getStore()
    if (deadline) options.signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline
  },
})
