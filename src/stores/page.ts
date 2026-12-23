import { defineStore } from 'pinia'
import type { SitePage, WpPage } from '@/types/wordpress'

interface PageState {
  pages: SitePage[]
  currentSlug: string | null
}

export const usePageStore = defineStore('page', {
  state: (): PageState => ({
    pages: [],
    currentSlug: null,
  }),
  getters: {
    getPages: (state): SitePage[] => state.pages,
    getCurrentSlug: (state): string | null => state.currentSlug,
    getCurrentPage(): SitePage | null {
      return this.getPages.find(page => page.slug === this.getCurrentSlug) || null
    },
    getCurrentPageIsFetched(): boolean {
      return !!this.getCurrentPage
    },
    getCurrentPageIsNotFound(): boolean {
      return !!this.getCurrentPage?.isNotFound
    },
    getIsHomePage(): boolean {
      return this.getCurrentSlug === 'home'
    },
    getIsMapPage(): boolean {
      return !this.getIsHomePage && this.getCurrentSlug === 'virtual-nazca-earth-map'
    },
    getIsSimPage(): boolean {
      return !this.getIsHomePage && !this.getIsMapPage && this.getCurrentSlug === 'simulation-experiment'
    },
    getIsNotPreRendered(): boolean {
      return !this.getIsHomePage && !this.getIsMapPage && !this.getIsSimPage && this.getCurrentSlug === 'virtual-nazca-earth'
    },
  },
  actions: {
    async fetchPage({ apiBase, slug }: { apiBase: string, slug: string }) {
      const fetchedPage = await useApi<WpPage[]>(`${apiBase}pages?slug=${slug}&_fields=slug,title,content`)
      if (fetchedPage && Array.isArray(fetchedPage)) {
        this.pages = [
          ...this.getPages,
          ...(fetchedPage.length > 0
            ? fetchedPage
            : [{ slug, isNotFound: true }]),
        ]
      }
    },
    async fetchAllPages({ apiBase }: { apiBase: string }) {
      const menuStore = useMenuStore()
      const slugs = menuStore.getSlugs
      for (const slug of slugs) {
        const fetchedPage = await useApi<WpPage[]>(`${apiBase}pages?slug=${slug}&_fields=slug,title,content`)
        if (fetchedPage && Array.isArray(fetchedPage)) {
          this.pages = [
            ...this.getPages,
            ...(fetchedPage.length > 0
              ? fetchedPage
              : [{ slug, isNotFound: true }]),
          ]
        }
      }
    },
    async fetchCurrentPage({ apiBase }: { apiBase: string }) {
      if (this.currentSlug) {
        await this.fetchPage({ apiBase, slug: this.currentSlug })
      }
    },
    async setCurrentSlug({ slug }: { slug: string }) {
      this.currentSlug = slug
    },
  },
})
