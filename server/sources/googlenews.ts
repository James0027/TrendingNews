const rss = (url: string) => defineRSSSource(url, { hiddenDate: false })

export default defineSource({
  googlenews: rss('https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en'),
  'googlenews-china': rss('https://news.google.com/rss/headlines/section/topic/NATION?hl=zh-CN&gl=CN&ceid=CN:zh-Hans'),
  'googlenews-politics': rss('https://news.google.com/rss/search?q=politics&hl=en-US&gl=US&ceid=US:en'),
  'googlenews-business': rss('https://news.google.com/rss/headlines/section/topic/BUSINESS?hl=en-US&gl=US&ceid=US:en'),
  'googlenews-technology': rss('https://news.google.com/rss/headlines/section/topic/TECHNOLOGY?hl=en-US&gl=US&ceid=US:en'),
  'googlenews-sports': rss('https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-US&gl=US&ceid=US:en'),
  'googlenews-entertainment': rss('https://news.google.com/rss/headlines/section/topic/ENTERTAINMENT?hl=en-US&gl=US&ceid=US:en'),
  'googlenews-health': rss('https://news.google.com/rss/headlines/section/topic/HEALTH?hl=en-US&gl=US&ceid=US:en'),
  'googlenews-science': rss('https://news.google.com/rss/headlines/section/topic/SCIENCE?hl=en-US&gl=US&ceid=US:en'),
  'googlenews-education': rss('https://news.google.com/rss/search?q=education&hl=en-US&gl=US&ceid=US:en'),
})
