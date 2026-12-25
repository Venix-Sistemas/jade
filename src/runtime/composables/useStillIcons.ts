// runtime/composables/useStillIcons.ts
import { onMounted } from 'vue'

const ICONS = 'svg.venix-icon, .venix-icon svg'

/** Seconds into an icon's animation by which it is fully drawn: where it stops. */
const DRAWN = 3

let watching = false

/**
 * Stops the animated icons of `<JadeIcon>` for who asks the system for less
 * motion (WCAG 2.2.2). They animate with SMIL, which no CSS media query
 * reaches. An observer, since an icon is only drawn once its data arrives and
 * is drawn again on each change: one for the whole page, and only while the
 * system asks for it.
 */
function watchIcons() {
  if (watching) return
  watching = true

  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  const stop = (icon: SVGSVGElement) => {
    icon.setCurrentTime?.(DRAWN)
    icon.pauseAnimations?.()
  }
  const observer = new MutationObserver((records) => {
    for (const { addedNodes } of records) {
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue
        if (node.matches(ICONS)) stop(node as SVGSVGElement)
        else node.querySelectorAll<SVGSVGElement>(ICONS).forEach(stop)
      }
    }
  })
  const sync = () => {
    const icons = document.querySelectorAll<SVGSVGElement>(ICONS)
    if (query.matches) {
      icons.forEach(stop)
      observer.observe(document.body, { childList: true, subtree: true })
    }
    else {
      observer.disconnect()
      icons.forEach(icon => icon.unpauseAnimations?.())
    }
  }

  sync()
  query.addEventListener('change', sync)
}

/** Call it from a component that shows icons (see `watchIcons`). */
export const useStillIcons = () => onMounted(watchIcons)
