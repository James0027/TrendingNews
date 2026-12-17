import { rss2json } from './rss2json'
import { myFetch } from './fetch'
vi.mock('./fetch', () => ({ myFetch: vi.fn() }))
describe('RSS and Atom normalization', () => {
  it('selects the article link rather than a feed self link', async () => {
    vi.mocked(myFetch).mockResolvedValue('<feed><title>Test</title><entry><title>AI release</title><id>x</id><link rel="self" type="application/atom+xml" href="https://example.com/feed/1"/><link rel="alternate" type="text/html" href="https://example.com/article"/><updated>2026-10-14T12:00:00Z</updated></entry></feed>')
    const feed = await rss2json('https://example.com/feed'); expect(feed?.items[0].link).toBe('https://example.com/article')
  })
  it('retains the publisher date for RSS entries', async () => {
    vi.mocked(myFetch).mockResolvedValue('<rss><channel><title>Test</title><item><title>Story</title><link>https://example.com/news</link><pubDate>Wed, 14 Oct 2026 12:00:00 GMT</pubDate></item></channel></rss>')
    const feed = await rss2json('https://example.com/feed'); expect(feed?.items[0].created).toContain('14 Oct 2026')
  })
  it('reads RSS 1.0 RDF feeds and their Dublin Core dates', async () => {
    vi.mocked(myFetch).mockResolvedValue(`
      <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
        <channel><title>Nature</title><link>https://www.nature.com/</link></channel>
        <item><title>Research &amp; story</title><link>https://www.nature.com/articles/example</link><dc:date>2026-11-18T04:00:00Z</dc:date><description>Research summary</description></item>
      </rdf:RDF>
    `)
    const feed = await rss2json('https://www.nature.com/nature.rss')
    expect(feed?.title).toBe('Nature')
    expect(feed?.items[0]).toMatchObject({
      title: 'Research & story',
      link: 'https://www.nature.com/articles/example',
      created: '2026-11-18T04:00:00Z',
      description: 'Research summary',
    })
  })
  it('retains Google Trends traffic and picture metadata', async () => {
    vi.mocked(myFetch).mockResolvedValue(`
      <rss xmlns:ht="https://trends.google.com/trending/rss"><channel><title>Daily Search Trends</title>
        <item><title>term</title><link>https://trends.google.com/trending/rss?geo=US</link><ht:approx_traffic>1000+</ht:approx_traffic><ht:picture>https://example.com/picture.jpg</ht:picture><ht:picture_source>Example News</ht:picture_source></item>
      </channel></rss>
    `)
    const feed = await rss2json('https://trends.google.com/trending/rss?geo=US')
    expect(feed?.items[0]).toMatchObject({
      approxTraffic: '1000+',
      picture: 'https://example.com/picture.jpg',
      pictureSource: 'Example News',
    })
  })
  it('rejects HTML responses masquerading as feeds', async () => {
    vi.mocked(myFetch).mockResolvedValue('<html><body>blocked</body></html>')
    await expect(rss2json('https://example.com/feed')).rejects.toThrow('Invalid RSS')
  })
})
