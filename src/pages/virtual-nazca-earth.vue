<template>
  <div>
    <h2 class="text-lg font-bold uppercase pb-4 w-full text-center">
      {{ pageStore.getCurrentPage?.title?.rendered }}
    </h2>
    <div v-if="pageStore.getCurrentPage?.isNotFound" class="flex flex-col items-center gap-4">
      <span class="text-4xl">404</span>
      <span>Page not found</span>
    </div>
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div v-else-if="pageContent" v-html="pageContent" />
  </div>
</template>

<script setup lang="ts">
interface Object2VrPlayerInstance {
  readConfigUrl: (url: string) => void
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

const pageContent = ref('')
const pageStore = usePageStore()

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

const setupPage = async () => {
  const renderedHtml = pageStore.getCurrentPage?.content?.rendered
  if (!renderedHtml || pageStore.getCurrentPageIsNotFound) {
    return
  }

  const object2vrConfigs: Object2VrConfig[] = []

  // Extract any <script> tags in the fetched content
  const tempDoc = new DOMParser().parseFromString(renderedHtml, 'text/html')
  const newScripts = [...tempDoc.getElementsByTagName('script')]

  if (newScripts.length > 0) {
    const newSplit = splitScriptsByType(newScripts)
    const existingSplit = splitScriptsByType([...document.getElementsByTagName('script')])

    // Filter external scripts that are not already added and are for object2vr
    const toAddExternal = newSplit.external.filter(
      newScript =>
        newScript.toLowerCase().includes('object2vr')
        && !existingSplit.external.includes(newScript),
    )

    await Promise.all(toAddExternal.map(src => loadExternalScript(src)))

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

  pageContent.value = tempDoc.body.innerHTML

  await nextTick()

  for (const config of object2vrConfigs) {
    const Object2VrPlayer = getObject2VrPlayer(config.player)
    if (Object2VrPlayer) {
      const object2vrContainer = document.getElementById(config.name)
      if (object2vrContainer && object2vrContainer.parentNode) {
        const wrapper = document.createElement('div')
        object2vrContainer.parentNode.insertBefore(wrapper, object2vrContainer)
        wrapper.appendChild(object2vrContainer)
        wrapper.classList.add('object2vr')
        object2vrContainer.removeAttribute('style')

        const obj = new Object2VrPlayer(config.name)
        obj.readConfigUrl(config.url)
      }
    }
  }
}

onMounted(() => {
  if (!pageContent.value) {
    setupPage()
  }
})

await pageStore.setCurrentSlug({ slug: 'virtual-nazca-earth' })
</script>
