import { collectFeed } from '#/utils/feed-service'
export default defineEventHandler(async event => collectFeed(String(getQuery(event).id ?? '')))
