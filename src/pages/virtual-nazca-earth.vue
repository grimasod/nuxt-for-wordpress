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

interface ViewerOverlay {
  element: HTMLDivElement
  startLoading: (label?: string) => void
  update: (percent: number, label?: string) => void
  fail: (message: string) => void
  remove: () => void
}

const pageContent = ref('')
const pageStore = usePageStore()
const activeTimers: number[] = []
let externalScriptsPromise: Promise<void> | null = null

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

const createViewerOverlay = (onStart: () => void): ViewerOverlay => {
  const overlay = document.createElement('div')
  overlay.className = 'absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded border border-zinc-200 bg-zinc-100/95 p-6 text-center text-zinc-700 transition-opacity duration-300'

  // Opt-in prompt state
  const promptBox = document.createElement('div')
  promptBox.className = 'flex max-w-sm flex-col items-center gap-3'

  const title = document.createElement('p')
  title.className = 'text-base font-semibold text-zinc-800 pb-0'
  title.textContent = 'Interactive 3D Object VR Viewer'

  const warning = document.createElement('p')
  warning.className = 'text-sm text-zinc-600 pb-0'
  warning.textContent = 'Large download: this 360° viewer streams high-resolution imagery and may take a minute or longer to load depending on your connection.'

  const loadButton = document.createElement('button')
  loadButton.type = 'button'
  loadButton.className = 'mt-1 rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2'
  loadButton.textContent = 'Load Object VR Viewer'
  loadButton.addEventListener('click', () => {
    loadButton.disabled = true
    onStart()
  })

  promptBox.append(title, warning, loadButton)

  // Progress / loading state (hidden until user opts in)
  const loadingBox = document.createElement('div')
  loadingBox.setAttribute('role', 'status')
  loadingBox.setAttribute('aria-live', 'polite')
  loadingBox.className = 'hidden flex-col items-center justify-center gap-3'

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

  loadingBox.append(spinner, label, barTrack, percentText)
  overlay.append(promptBox, loadingBox)

  return {
    element: overlay,
    startLoading(text?: string) {
      promptBox.classList.add('hidden')
      loadingBox.classList.remove('hidden')
      loadingBox.classList.add('flex')
      if (text) {
        label.textContent = text
      }
    },
    update(percent: number, text?: string) {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)))
      barFill.style.width = `${clamped}%`
      percentText.textContent = `${clamped}%`
      if (text) {
        label.textContent = text
      }
    },
    fail(message: string) {
      promptBox.classList.add('hidden')
      loadingBox.classList.remove('hidden')
      loadingBox.classList.add('flex')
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

  // Render text content immediately without downloading heavy Object2VR assets yet
  pageContent.value = tempDoc.body.innerHTML

  await nextTick()

  const ensureExternalScriptsLoaded = (): Promise<void> => {
    if (!externalScriptsPromise) {
      externalScriptsPromise = toAddExternal.length > 0
        ? Promise.all(toAddExternal.map(src => loadExternalScript(src))).then(() => undefined)
        : Promise.resolve()
    }
    return externalScriptsPromise
  }

  const startViewer = async (config: Object2VrConfig, overlay: ViewerOverlay) => {
    overlay.startLoading('Loading Object VR scripts...')

    try {
      await ensureExternalScriptsLoaded()
    } catch (err) {
      console.error('Failed to load Object2VR scripts', err)
      externalScriptsPromise = null
      overlay.fail('Unable to load Object VR viewer. Please refresh to try again.')
      return
    }

    const Object2VrPlayer = getObject2VrPlayer(config.player)
    if (!Object2VrPlayer) {
      overlay.fail('Object VR viewer unavailable.')
      return
    }

    overlay.update(5, 'Loading Object VR imagery (large download)...')
    const obj = new Object2VrPlayer(config.name)
    obj.readConfigUrl(config.url)

    const pollId = window.setInterval(() => {
      const rawProgress = typeof obj.getPercentLoaded === 'function' ? obj.getPercentLoaded() : 0
      const percent = rawProgress <= 1 ? rawProgress * 100 : rawProgress
      if (obj.isLoaded || percent >= 100) {
        window.clearInterval(pollId)
        overlay.update(100, 'Ready')
        overlay.remove()
      } else if (percent > 0) {
        overlay.update(percent, 'Loading Object VR imagery...')
      }
    }, 150)
    activeTimers.push(pollId)
  }

  // Mount opt-in cards over each Object2VR container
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

      const overlay = createViewerOverlay(() => {
        void startViewer(config, overlay)
      })
      stage.appendChild(overlay.element)
      wrapper.appendChild(stage)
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
