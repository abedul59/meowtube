<script setup>
defineProps({
  videoHome: { type: String, required: true }
})
</script>

<template>
  <nav aria-label="影片導覽" class="mb-6 flex flex-wrap gap-3">
    <NuxtLink to="/" class="rounded-lg border border-gray-700 bg-gray-800 px-4 py-2 font-bold text-gray-200 hover:bg-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
      返回主頁
    </NuxtLink>
    <NuxtLink :to="videoHome" class="rounded-lg border border-gray-700 bg-gray-800 px-4 py-2 font-bold text-gray-200 hover:bg-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
      返回影片首頁
    </NuxtLink>
  </nav>
</template>
