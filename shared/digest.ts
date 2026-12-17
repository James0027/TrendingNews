import type { SectionId } from './content-taxonomy'

export type DigestConfig = {
  configured: boolean
  emailMode: 'resend' | 'mock' | 'disabled'
  storage: 'upstash' | 'local' | 'unavailable'
  timezone: 'Asia/Shanghai'
  deliveryHour: number
  defaultSendHour: number
  deliveryDescription: string
}

export type DigestPreferences = {
  email: string
  sendHour: number
  sections: SectionId[]
  platformIds: string[]
  sourceIds: string[]
}

export type DigestResult =
  | { ok: true; status: 'confirmation_sent' | 'already_confirmed' }
  | { ok: true; status: 'mock_confirmation'; confirmUrl?: string }
  | { ok: false; error: string; message?: string }

export type DigestSubscriptionStatus = 'pending' | 'confirmed' | 'unsubscribed'

export type DigestBoardItem = {
  title: string
  url: string
  summary?: string
  info?: string
  image?: string
  publishedAt?: number | string
}

export type DigestBoard = {
  sourceId: string
  platformId: string
  platformName: string
  section: SectionId
  boardLabel: string
  contentKind: 'ranked' | 'feed' | 'video' | 'social'
  preview: 'article' | 'metadata' | 'embed'
  health: 'fresh' | 'stale' | 'unavailable'
  checkedTime?: number
  items: DigestBoardItem[]
}

export type DigestContent = {
  version: 1
  generatedAt: number
  snapshotGeneratedAt: number
  snapshotFresh: boolean
  preferences: Pick<DigestPreferences, 'sections' | 'platformIds' | 'sourceIds'>
  sections: Array<{ id: SectionId; label: string; boards: DigestBoard[] }>
  boards: number
  itemCount: number
}
