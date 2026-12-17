import { createRequire } from "node:module"
import { resolve } from "node:path"
import process from "node:process"

const requireApi = createRequire(resolve(process.cwd(), "package.json"))

export async function loadApi<T = any>(relativePath: string): Promise<T> {
  return requireApi(resolve(process.cwd(), relativePath)) as T
}
