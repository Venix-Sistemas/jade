<template>
  <div>
    <!-- `?label` shows the theme's name on the button; `?bare` takes its background off, on a header with a text color of its own -->
    <header :style="bare && { color: 'var(--jade-text-muted)' }">
      <JadeThemeSwitcher
        :show-label="query.has('label')"
        :button-colors="bare ? { light: BARE, dark: BARE } : undefined"
      />
    </header>
    <p id="state">
      {{ theme.value.value }}|{{ mode.value.value }}
    </p>
  </div>
</template>

<script setup>
const { theme, mode } = useJade()
const query = useRequestURL().searchParams
// For the tests to call `theme.customize()` and the other actions
if (import.meta.client) window.__jade = { theme, mode }
const bare = query.has('bare')
const BARE = { background: 'transparent', border: 'transparent', icon: 'currentColor', hover: 'rgb(127 127 127 / 0.25)' }
</script>
