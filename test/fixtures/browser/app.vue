<template>
  <div>
    <JadeThemeSwitcher />
    <p id="state">
      {{ theme.value.value }}|{{ mode.value.value }}
    </p>
  </div>
</template>

<script setup>
const { theme, mode } = useJade()
</script>
