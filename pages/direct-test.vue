<script setup>
const { enabled } = useDirectTestToggle()
</script>

<template>
  <DirectPlaybackTest v-if="enabled" />
  <div v-else class="min-h-screen bg-gray-900 p-8 text-center text-white">
    <template v-if="enabled === false">
      <p class="mb-4">測試功能在這台裝置上是關閉的。</p>
      <NuxtLink to="/admin" class="underline">到後台開啟</NuxtLink>
    </template>
  </div>
</template>
