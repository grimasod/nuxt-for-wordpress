<template>
  <div>
    <h2 class="text-lg font-bold uppercase pb-4 w-full text-center">
      {{ pageStore.getCurrentPage?.title?.rendered }}
    </h2>
    <div v-if="pageStore.getCurrentPage?.isNotFound" class="flex flex-col items-center gap-4">
      <span class="text-4xl">404</span>
      <span>Page not found</span>
    </div>
    <template v-else>
      <div
        v-if="!pageContent"
        role="status"
        aria-live="polite"
        class="flex flex-col items-center justify-center gap-3 py-16 text-zinc-600"
      >
        <div class="h-10 w-10 animate-spin rounded-full border-4 border-zinc-200 border-t-sky-600" />
        <p class="text-sm font-medium">
          Loading Virtual Nazca Earth...
        </p>
      </div>
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div v-else v-html="pageContent" />
    </template>
  </div>
</template>

<script setup lang="ts">
interface Object2VrPlayerInstance {
  readConfigUrl: (url: string) => void
  getPercentLoaded?: () => number
  isLoaded?: boolean
}

type Object2VrPlayerConstructor = new (containerId: string) => Object2VrPlayerInstance

interface Object2VrConfig {
  player: string
  name: string
  url: string
}

interface SplitScripts {
  external: string[]
  inline: string[]
}

interface LoaderOverlay {
  element: HTMLDivElement
  update: (percent: number, label?: string) => void
  fail: (message: string) => void
  remove: () => void
}

const pageContent = ref('')
const pageStore = usePageStore()
const activeTimers: number[] = []

const loadExternalScript = (src: string): Promise<void> => {
  return new Promise((resolve, reject) => {
    const externalScript = document.createElement('script')
    externalScript.setAttribute('src', src)
    externalScript.setAttribute('type', 'text/javascript')
    document.head.appendChild(externalScript)

    externalScript.onload = () => resolve()
    externalScript.onerror = event => reject(event)
  })
}

const splitScriptsByType = (scripts: HTMLScriptElement[]): SplitScripts => {
  const split: SplitScripts = {
    external: [],
    inline: [],
  }
  for (const s of scripts) {
    if (s.src) {
      split.external.push(s.src)
    } else if (s.innerHTML) {
      split.inline.push(s.innerHTML)
    }
  }
  return split
}

const getObject2VrPlayer = (playerName: string): Object2VrPlayerConstructor | null => {
  const globalWindow = window as unknown as Record<string, unknown>
  const candidate = globalWindow[playerName] ?? globalWindow.object2vrPlayer
  return typeof candidate === 'function' ? (candidate as Object2VrPlayerConstructor) : null
}

const createLoaderOverlay = (): LoaderOverlay => {
  const overlay = document.createElement('div')
  overlay.setAttribute('role', 'status')
  overlay.setAttribute('aria-live', 'polite')
  overlay.className = 'absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded bg-zinc-100/95 p-6 text-center text-zinc-700 transition-opacity duration-300'

  const spinner = document.createElement('div')
  spinner.className = 'h-10 w-10 animate-spin rounded-full border-4 border-zinc-300 border-t-sky-600'

  const label = document.createElement('p')
  label.className = 'text-sm font-medium pb-0'
  label.textContent = 'Loading Object VR viewer...'

  const barTrack = document.createElement('div')
  barTrack.className = 'h-2 w-48 max-w-full overflow-hidden rounded-full bg-zinc-300'

  const barFill = document.createElement('div')
  barFill.className = 'h-full w-0 rounded-full bg-sky-600 transition-all duration-200'
  barTrack.appendChild(barFill)

  const percentText = document.createElement('span')
  percentText.className = 'text-xs text-zinc-500 tabular-nums'
  percentText.textContent = '0%'

  overlay.append(spinner, label, barTrack, percentText)

  return {
    element: overlay,
    update(percent: number, text?: string) {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)))
      barFill.style.width = `${clamped}%`
      percentText.textContent = `${clamped}%`
      if (text) {
        label.textContent = text
      }
    },
    fail(message: string) {
      spinner.classList.add('hidden')
      barTrack.classList.add('hidden')
      percentText.classList.add('hidden')
      label.textContent = message
    },
    remove() {
      overlay.classList.add('opacity-0', 'pointer-events-none')
      const removeTimer = window.setTimeout(() => {
        overlay.remove()
      }, 300)
      activeTimers.push(removeTimer)
    },
  }
}

const setupPage = async () => {
  const renderedHtml = pageStore.getCurrentPage?.content?.rendered
  if (!renderedHtml || pageStore.getCurrentPageIsNotFound) {
    return
  }

  const object2vrConfigs: Object2VrConfig[] = []
  let toAddExternal: string[] = []

  // Extract any <script> tags in the fetched content
  const tempDoc = new DOMParser().parseFromString(renderedHtml, 'text/html')
  const newScripts = [...tempDoc.getElementsByTagName('script')]

  if (newScripts.length > 0) {
    const newSplit = splitScriptsByType(newScripts)
    const existingSplit = splitScriptsByType([...document.getElementsByTagName('script')])

    toAddExternal = newSplit.external.filter(
      newScript =>
        newScript.toLowerCase().includes('object2vr')
        && !existingSplit.external.includes(newScript),
    )

    const inlineScripts = newSplit.inline.filter(newScript =>
      newScript.toLowerCase().includes('object2vr'),
    )

    if (inlineScripts.length > 0) {
      const urlRegEx = /new (?<player>.+?_object2vrPlayer)\('(?<name>.+?)'\)[\s\S]+?readConfigUrl\('(?<url>.+?\/object\.xml)'\)/
      for (const scriptText of inlineScripts) {
        const groups = urlRegEx.exec(scriptText)?.groups
        if (groups?.player && groups.name && groups.url) {
          object2vrConfigs.push({
            player: groups.player,
            name: groups.name,
            url: groups.url,
          })
        }
      }
    }
  }

  // Remove all (external and inline) scripts from page content before rendering
  for (const toRemove of newScripts) {
    toRemove.parentNode?.removeChild(toRemove)
  }

  // Render text content immediately so users see the page + loaders right away
  pageContent.value = tempDoc.body.innerHTML

  await nextTick()

  // Mount container wrappers and loaders before fetching heavy external scripts & images
  const loaders = new Map<string, LoaderOverlay>()
  for (const config of object2vrConfigs) {
    const object2vrContainer = document.getElementById(config.name)
    if (object2vrContainer && object2vrContainer.parentNode) {
      const wrapper = document.createElement('div')
      const stage = document.createElement('div')
      stage.className = 'relative'
      object2vrContainer.parentNode.insertBefore(wrapper, object2vrContainer)
      wrapper.classList.add('object2vr')
      object2vrContainer.removeAttribute('style')
      object2vrContainer.classList.add('w-full', 'h-full')
      stage.appendChild(object2vrContainer)

      const loader = createLoaderOverlay()
      stage.appendChild(loader.element)
      wrapper.appendChild(stage)
      loaders.set(config.name, loader)
    }
  }

  try {
    if (toAddExternal.length > 0) {
      await Promise.all(toAddExternal.map(src => loadExternalScript(src)))
    }
  } catch (err) {
    console.error('Failed to load Object2VR scripts', err)
    for (const loader of loaders.values()) {
      loader.fail('Unable to load Object VR viewer. Please refresh to try again.')
    }
    return
  }

  for (const config of object2vrConfigs) {
    const loader = loaders.get(config.name)
    const Object2VrPlayer = getObject2VrPlayer(config.player)
    if (!Object2VrPlayer) {
      loader?.fail('Object VR viewer unavailable.')
      continue
    }

    const obj = new Object2VrPlayer(config.name)
    obj.readConfigUrl(config.url)

    if (loader) {
      loader.update(5, 'Loading Object VR imagery (large file)...')
      const pollId = window.setInterval(() => {
        const rawProgress = typeof obj.getPercentLoaded === 'function' ? obj.getPercentLoaded() : 0
        const percent = rawProgress <= 1 ? rawProgress * 100 : rawProgress
        if (obj.isLoaded || percent >= 100) {
          window.clearInterval(pollId)
          loader.update(100, 'Ready')
          loader.remove()
        } else if (percent > 0) {
          loader.update(percent, 'Loading Object VR imagery...')
        }
      }, 150)
      activeTimers.push(pollId)
    }
  }
}

onMounted(() => {
  if (!pageContent.value) {
    setupPage()
  }
})

onUnmounted(() => {
  for (const id of activeTimers) {
    window.clearInterval(id)
    window.clearTimeout(id)
  }
  activeTimers.length = 0
})
</script>
