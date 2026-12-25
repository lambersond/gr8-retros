import { createElement, lazy, useState, type ComponentType } from 'react'

/**
 * Like `lazy`, for a component worth fetching before it is asked for. Once
 * `preload` is done it shows at once, where React holds back a `lazy` one for
 * 300 ms the first time, even when its file is already here.
 */
export function preloadable<Props extends object>(
  load: () => Promise<ComponentType<Props>>,
) {
  let loaded: ComponentType<Props> | undefined

  const fetchComponent = async () => {
    loaded = await load()
    return { default: loaded }
  }
  const Lazy = lazy(fetchComponent)

  function Preloadable(props: Props) {
    // Chosen once: what is already on screen must not start over.
    const [Component] = useState<ComponentType<Props>>(() => loaded ?? Lazy)
    return createElement(Component, props)
  }

  Preloadable.preload = async () => {
    try {
      await fetchComponent()
    } catch {
      // Fetched again when it is opened.
    }
  }

  return Preloadable
}
