export interface WpRenderedText {
  rendered: string
}

export interface WpPage {
  slug: string
  title?: WpRenderedText
  content?: WpRenderedText
}

export interface SitePage extends WpPage {
  isNotFound?: boolean
}

export interface WpMenu {
  id: number
}

export interface WpMenuItem {
  id: number
  url: string
  title?: WpRenderedText
  object_id?: number
  _embedded?: {
    'wp:menu-item-object'?: Array<{
      slug?: string
    }>
  }
}

export interface MenuItem {
  id: number
  url: string
  title: string
  slug: string
}

export interface WpMediaSize {
  source_url: string
  width: number
}

export interface WpMedia {
  source_url: string
  media_details: {
    sizes: Record<string, WpMediaSize>
  }
}

export interface HeaderImage {
  url: string
  srcset: string
}

export type IconName = 'close' | 'menu'
