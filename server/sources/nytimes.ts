export default defineSource({
  nytimes: defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/World.xml'),
  'nytimes-home': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml'),
  'nytimes-business': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Business.xml'),
  'nytimes-technology': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml'),
  'nytimes-arts': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Arts.xml'),
  'nytimes-health': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Health.xml'),
  'nytimes-science': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Science.xml'),
  'nytimes-education': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Education.xml'),
  'nytimes-politics': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml'),
  'nytimes-automobiles': defineRSSSource('https://rss.nytimes.com/services/xml/rss/nyt/Automobiles.xml'),
})
