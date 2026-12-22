<script setup>
import { festivalThemeStyle } from '~/utils/festivalThemes'

defineProps({
  theme: { type: Object, required: true },
  compact: Boolean
})
</script>

<template>
  <div class="festival-backdrop" :class="{ 'festival-backdrop--compact': compact }"
    :data-pattern="theme.pattern" :style="festivalThemeStyle(theme)">
    <div class="festival-copy">
      <span>{{ theme.collection }}</span>
      <strong>{{ theme.name }}</strong>
    </div>
    <span class="festival-icon" aria-hidden="true">{{ theme.icon }}</span>
  </div>
</template>

<style scoped>
.festival-backdrop {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 8.5rem;
  padding: 1.1rem clamp(1rem, 5vw, 3rem);
  overflow: hidden;
  color: var(--festival-accent);
  background: radial-gradient(ellipse at 87% 35%, var(--festival-surface), transparent 66%), var(--festival-base);
  border-bottom: 1px solid color-mix(in srgb, var(--festival-accent) 37%, transparent);
}
.festival-backdrop::before {
  position: absolute;
  content: '';
  inset: 0;
  z-index: -1;
  opacity: .17;
  mask-image: linear-gradient(100deg, transparent 20%, black);
}
[data-pattern="stars"]::before,
[data-pattern="dots"]::before {
  background: radial-gradient(circle at 25% 25%, currentColor 1px, transparent 2px) 0 0 / 29px 29px,
    radial-gradient(circle, currentColor 2px, transparent 3px) 5px 10px / 53px 53px;
}
[data-pattern="dots"]::before { background-size: 21px 21px, 43px 43px; }
[data-pattern="grid"]::before {
  background: repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 22px),
    repeating-linear-gradient(0deg, currentColor 0 2px, transparent 2px 22px);
}
[data-pattern="ribbon"]::before {
  background: repeating-linear-gradient(135deg, transparent 0 14px, currentColor 15px 17px, transparent 18px 27px);
}
[data-pattern="waves"]::before,
[data-pattern="glow"]::before {
  background: repeating-radial-gradient(ellipse at 90% 118%, transparent 0 12px, currentColor 14px 15px, transparent 17px 30px);
}
[data-pattern="glow"]::before { background: repeating-radial-gradient(circle at 83% 50%, transparent 0 25px, currentColor 26px 27px, transparent 28px 46px); }
[data-pattern="forest"]::before {
  background: linear-gradient(150deg, transparent 67%, currentColor 68% 73%, transparent 74%) 0 0 / 42px 56px,
    linear-gradient(210deg, transparent 67%, currentColor 68% 73%, transparent 74%) 0 0 / 42px 56px;
}
.festival-copy { display: grid; gap: .3rem; }
.festival-copy span { font-size: .78rem; letter-spacing: .12em; }
.festival-copy strong { color: #fff; font-size: clamp(1.4rem, 4vw, 2.4rem); }
.festival-icon { font-size: clamp(2.7rem, 7vw, 5rem); line-height: 1.2; }
.festival-backdrop--compact { min-height: 5.3rem; padding: .7rem; border: 0; }
.festival-backdrop--compact strong { font-size: .95rem; }
.festival-backdrop--compact .festival-icon { font-size: 1.7rem; }
</style>
