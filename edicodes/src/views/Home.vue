<template>
  <div class="pt-16" :class="{ deferred: !$route.hash }" dir="rtl">
    <HeroSection />
    <JourneySection />
    <AboutMeSection />
    <ProjectsSection />
    <PhilosophySection />
    <BlogSection />
    <ContactSection />
  </div>
</template>

<script setup>
import BlogSection from '@/components/BlogSection.vue'
import HeroSection from '@/components/HeroSection.vue'
import JourneySection from '@/components/JourneySection.vue'
import PhilosophySection from '@/components/PhilosophySection.vue'
import ContactSection from '@/components/ContactSection.vue'
import AboutMeSection from '@/components/AboutMeSection.vue'
import ProjectsSection from '@/components/ProjectsSection.vue'
</script>

<style scoped>
/* Keep every section searchable, but skip offscreen layout until needed.
   Anchor navigation needs the real heights of all preceding sections. */
.deferred > :nth-child(n + 3) {
  content-visibility: auto;
  contain-intrinsic-size: auto 800px;
}

.btn-primary {
  @apply px-6 py-3 bg-primary hover:bg-primary-dark text-white rounded-lg transition-colors duration-200 font-medium;
}

.btn-secondary {
  @apply px-6 py-3 bg-transparent hover:bg-white/10 text-white border border-white/20 hover:border-white/40 rounded-lg transition-all duration-200 font-medium;
}
</style> 