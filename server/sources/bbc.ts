export default defineSource({
  bbc: defineRSSSource('https://feeds.bbci.co.uk/news/world/rss.xml'),
  'bbc-politics': defineRSSSource('https://feeds.bbci.co.uk/news/politics/rss.xml'),
  'bbc-business': defineRSSSource('https://feeds.bbci.co.uk/news/business/rss.xml'),
  'bbc-technology': defineRSSSource('https://feeds.bbci.co.uk/news/technology/rss.xml'),
  'bbc-sport': defineRSSSource('https://feeds.bbci.co.uk/sport/rss.xml'),
  'bbc-entertainment': defineRSSSource('https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml'),
  'bbc-health': defineRSSSource('https://feeds.bbci.co.uk/news/health/rss.xml'),
  'bbc-science': defineRSSSource('https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'),
  'bbc-education': defineRSSSource('https://feeds.bbci.co.uk/news/education/rss.xml'),
})
