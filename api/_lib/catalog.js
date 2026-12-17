import { createRequire } from "node:module"
import * as taxonomyData from "../../shared/content-taxonomy-data.js"

const require = createRequire(import.meta.url)
const sourceConfig = require("../../shared/sources.json")

export const sources = sourceConfig

export const sourceById = Object.fromEntries(
  Object.entries(sources).map(([id, source]) => [id, { id, ...source }]),
)

export const activeSources = Object.values(sourceById).filter(
  source => !source.redirect && source.disable !== true,
)

export const activeSourceIds = new Set(activeSources.map(source => source.id))

export function resolveSource(sourceId) {
  const source = sourceById[sourceId]
  if (!source) return undefined
  const resolved = source.redirect ? sourceById[source.redirect] : source
  if (!resolved || resolved.disable === true) return undefined
  return resolved
}

export function getSourceMeta(sourceId) {
  return taxonomyData.getSourceMetaForSource(sourceId, sourceById[sourceId])
}

export const platformIds = new Set(
  activeSources.map(source => getSourceMeta(source.id).platformId),
)

export const sectionIdSet = new Set(taxonomyData.taxonomySectionIds)

export function sourceHomes() {
  return activeSources
    .map(source => source.home)
    .filter(value => typeof value === "string" && /^https?:\/\//i.test(value))
}
