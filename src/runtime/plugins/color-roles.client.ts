// runtime/plugins/color-roles.client.ts
import { defineNuxtPlugin } from '#app'
// @ts-expect-error written by the module, in development only
import config from '#build/jade-color-roles.mjs'
import { findBadSelector } from '../../shared/audit/page'
import { measureRoles } from '../../shared/audit/roles-page'
import type { ColorRole } from '../../shared/audit/roles-page'
import { AUDIT_SELECT_EVENT, COLOR_ROLES_EVENT, THEME_ATTRIBUTE } from '../../shared/constants'

// Development only: tells the server the color of each thing that has a
// function (`colorRoles` in `jade.audit.json`), which warns when two repeat.
export default defineNuxtPlugin((nuxtApp) => {
  const hot = import.meta.hot
  if (!hot) return
  const { roles, ignore } = config as { roles: ColorRole[], ignore: Array<{ where: string }> }

  const measure = () => {
    const message = { path: location.pathname, theme: document.documentElement.getAttribute(THEME_ATTRIBUTE) ?? '' }
    const badSelector = findBadSelector([...roles, ...ignore].flatMap(({ where }) => where))
    hot.send(COLOR_ROLES_EVENT, badSelector === undefined ? { ...message, pieces: measureRoles({ roles, ignore }) } : { ...message, badSelector })
  }

  // A moment later: the page has settled, and the theme's transition is over
  let timer: ReturnType<typeof setTimeout> | undefined
  let audited = false
  const later = () => {
    clearTimeout(timer)
    if (!audited) timer = setTimeout(measure, 1000)
  }
  nuxtApp.hook('app:mounted', later)
  nuxtApp.hook('page:finish', later)
  hot.on('vite:afterUpdate', later)
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: [THEME_ATTRIBUTE] })
  // `venix-jade audit` is on this page: it goes through the themes, and has a report of its own
  window.addEventListener(AUDIT_SELECT_EVENT, () => {
    audited = true
    clearTimeout(timer)
  })
})
