export type TopicPreset = {
  id: string
  label: string
  description: string
  keywords: readonly string[]
}

// These are literal title keywords, not semantic categories or new data sources.
export const topicPresets: readonly TopicPreset[] = [
  {
    id: 'ai',
    label: 'AI 大模型',
    description: '按 AI、人工智能、大模型及常见模型名称匹配标题。',
    keywords: ['AI', '人工智能', '大模型', 'OpenAI', 'ChatGPT', 'Claude', 'DeepSeek', 'Gemini'],
  },
  {
    id: 'tech',
    label: '科技数码',
    description: '按科技、手机、芯片及部分厂商名称匹配标题。',
    keywords: ['科技', '数码', '芯片', '手机', '苹果', '华为', '英伟达', 'NVIDIA', 'AI'],
  },
  {
    id: 'opensource',
    label: '开源开发',
    description: '按开源、开发平台及部分编程语言名称匹配标题。',
    keywords: ['开源', 'GitHub', 'GitLab', '开发者', '编程', '程序员', 'Rust', 'Python', 'JavaScript', 'TypeScript'],
  },
  {
    id: 'finance',
    label: '财经商业',
    description: '按财经、金融、投融资及市场相关词匹配标题。',
    keywords: ['财经', '金融', '商业', '股市', '股票', '投资', '融资', '财报', '利率', '经济', 'economy', 'stocks'],
  },
  {
    id: 'society',
    label: '社会热点',
    description: '按民生、教育、医疗、交通等公共生活相关词匹配标题。',
    keywords: ['社会', '民生', '教育', '医疗', '交通', '住房', '就业', '高考', '养老'],
  },
  {
    id: 'world',
    label: '国际视野',
    description: '按国际、外交及部分地区或国际组织名称匹配标题。',
    keywords: ['国际', '全球', '外交', '联合国', '美国', '欧洲', '欧盟', '中东', '战争', 'world', 'global', 'United Nations'],
  },
]

export const exclusionPresets: readonly { id: string; label: string; keywords: readonly string[] }[] = [
  { id: 'jobs', label: '排除招聘', keywords: ['招聘', '招募', '内推', '校招', '社招', '实习', 'hiring', 'job opening'] },
  { id: 'promotion', label: '排除推广', keywords: ['广告', '推广', '抽奖', '优惠券', '带货', 'sponsored'] },
]

export const defaultTopicIds: readonly string[] = ['ai']
export const defaultExclusionIds: readonly string[] = ['jobs']

export function getPresetKeywords(ids: readonly string[]): string[] {
  return [...new Set(ids.flatMap(id => topicPresets.find(preset => preset.id === id)?.keywords ?? []))]
}

export function getPresetExclusions(ids: readonly string[]): string[] {
  return [...new Set(ids.flatMap(id => exclusionPresets.find(preset => preset.id === id)?.keywords ?? []))]
}
