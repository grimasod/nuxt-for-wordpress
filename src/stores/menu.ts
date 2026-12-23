import { defineStore } from 'pinia'
import type { HeaderImage, MenuItem, WpMedia, WpMenu, WpMenuItem } from '@/types/wordpress'

interface MenuState {
  menuId: number | null
  items: MenuItem[]
  headerImage: HeaderImage | null
  isMenuOpen: boolean
}

export const useMenuStore = defineStore('menu', {
  state: (): MenuState => ({
    menuId: null,
    items: [],
    headerImage: null,
    isMenuOpen: false,
  }),
  getters: {
    getItems: (state): MenuItem[] => state.items,
    getHasItems(): boolean {
      return this.getItems.length > 0
    },
    getSlugs(): string[] {
      return this.getItems.map(item => item.slug).filter(Boolean)
    },
    getHeaderImage: (state): HeaderImage | null => state.headerImage,
    getHasHeaderImage(): boolean {
      return !!this.getHeaderImage
    },
    getIsMenuOpen: (state): boolean => state.isMenuOpen,
  },
  actions: {
    async fetchMenu({ apiBase, apiKey }: { apiBase: string, apiKey?: string }) {
      if (this.items.length === 0) {
        const fetchedMenu = await useApi<WpMenu[]>(`${apiBase}menus?slug=home&_fields=id`, apiKey ?? null)
        if (fetchedMenu && Array.isArray(fetchedMenu) && fetchedMenu.length > 0 && fetchedMenu[0]) {
          this.menuId = fetchedMenu[0].id
          const fetchedItems = await useApi<WpMenuItem[]>(
            `${apiBase}menu-items?menus=${fetchedMenu[0].id}&_embed=1&_fields=id,url,title,object_id,_links.wp:menu-item-object`,
            apiKey ?? null,
          )
          if (fetchedItems) {
            this.items = fetchedItems.map(item => ({
              id: item.id,
              url: item.url,
              title: item.title?.rendered || '',
              slug: item._embedded?.['wp:menu-item-object']?.[0]?.slug || '',
            }))
          }
        } else {
          console.error('menu items not found')
        }
      }
    },
    async fetchHeaderImage({ apiBase }: { apiBase: string }) {
      if (!this.headerImage) {
        const fetchedImage = await useApi<WpMedia[]>(
          `${apiBase}media?slug=header-image&_fields=source_url,media_details`,
        )
        const firstImage = fetchedImage?.[0]
        if (firstImage) {
          this.headerImage = {
            url: firstImage.source_url,
            srcset: Object.entries(firstImage.media_details.sizes)
              .filter(([sizeName]) => sizeName !== 'thumbnail')
              .map(([, size]) => `${size.source_url} ${size.width}w`)
              .join(),
          }
        } else {
          console.error('header image not found')
        }
      }
    },
    openMenu() {
      this.isMenuOpen = true
    },
    closeMenu() {
      this.isMenuOpen = false
    },
  },
})
