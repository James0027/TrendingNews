import { myFetch } from '../server/utils/fetch'
import { rss2json } from '../server/utils/rss2json'
Object.assign(globalThis, { myFetch })
for (const url of ['https://feeds.bbci.co.uk/news/world/rss.xml', 'https://www.theguardian.com/world/rss', 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml']) {
  try { const data = await rss2json(url); console.log(JSON.stringify({ host: new URL(url).hostname, items: data?.items.length, first: data?.items[0]?.title })) }
  catch (error: any) { console.log(JSON.stringify({ host: new URL(url).hostname, error: error.message, cause: error.cause?.code })) }
}
