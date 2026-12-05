<template>
  <main class="editorial-home pt-16" dir="rtl">
    <HeroSection />
    <ProjectsSection />
    <BlogSection />
    <AboutMeSection />
    <JourneySection />
    <PhilosophySection />
    <ContactSection />
  </main>
</template>

<script setup>
import BlogSection from '@/components/BlogSection.vue'
import HeroSection from '@/components/HeroSection.vue'
import JourneySection from '@/components/JourneySection.vue'
import PhilosophySection from '@/components/PhilosophySection.vue'
import ContactSection from '@/components/ContactSection.vue'
import AboutMeSection from '@/components/AboutMeSection.vue'
import ProjectsSection from '@/components/ProjectsSection.vue'
import analyticsService from '@/services/analyticsService'
import { onMounted } from 'vue'

onMounted(() => {
  // Record a page view for the homepage
  analyticsService.recordGenericPageView('/')
    .catch(err => console.error('Error recording page view:', err))
})
</script>

<style scoped>
.editorial-home{background:#0b1220}
.editorial-home :deep(section[id]){scroll-margin-top:5rem}
</style>
