<template>
  <section id="blog" ref="section" class="py-16">
    <div class="container mx-auto px-4 sm:px-6 lg:px-8">
      <h2 class="text-4xl font-bold mb-12 text-center font-vazir">
        <span class="text-primary">وبلاگ</span> من
      </h2>
      
      <!-- Loading state -->
      <div v-if="!requested" class="flex justify-center py-12">
        <router-link to="/blog" class="text-primary">مشاهده همه مطالب</router-link>
      </div>
      <div v-else-if="loading" role="status" aria-label="در حال بارگذاری مطالب" class="flex justify-center py-12">
        <div class="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
      
      <!-- Error state -->
      <div v-else-if="error" role="alert" class="flex flex-col items-center justify-center py-12 px-4 bg-black/40 rounded-2xl border border-white/5">
        <div class="w-16 h-16 bg-red-500/10 rounded-lg flex items-center justify-center mb-4">
          <font-awesome-icon icon="exclamation-circle" class="text-2xl text-red-500" />
        </div>
        <h3 class="text-xl font-semibold mb-2 font-vazir text-white">خطایی رخ داد</h3>
        <p class="text-white/70 text-center font-vazir max-w-lg">
          در بارگذاری مطالب مشکلی پیش آمد. اتصال را بررسی کنید.
        </p>
        <button type="button" class="mt-4 text-primary" @click="loadPosts">تلاش دوباره</button>
        <router-link to="/blog" class="mt-4 text-primary">باز کردن وبلاگ</router-link>
      </div>
      
      <!-- Empty state -->
      <div v-else-if="posts.length === 0" class="flex flex-col items-center justify-center py-12 px-4 bg-black/40 rounded-2xl border border-white/5">
        <div class="w-16 h-16 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
          <font-awesome-icon icon="book" class="text-2xl text-primary" />
        </div>
        <h3 class="text-xl font-semibold mb-2 font-vazir text-white">هنوز مطلبی منتشر نشده</h3>
        <p class="text-white/70 text-center font-vazir max-w-lg">
          در حال آماده‌سازی مطالب آموزشی و مقالات جذاب هستم. به زودی با محتوای مفید در خدمت شما خواهم بود.
        </p>
      </div>
      
      <!-- Posts grid - showing only the latest 3 posts -->
      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PostCard v-for="post in posts.slice(0, 3)" :key="post.id" :post="post" />
      </div>
      
      <!-- View all posts button -->
      <div v-if="posts.length > 0" class="flex justify-center mt-10">
        <router-link 
          to="/blog" 
          class="px-6 py-3 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg transition-colors duration-300 font-vazir"
        >
          مشاهده همه مطالب
        </router-link>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import PostCard from '@/components/PostCard.vue'

const section = ref(null)
const posts = ref([])
const requested = ref(false)
const loading = ref(false)
const error = ref(false)
let observer
let active

async function loadPosts() {
  if (loading.value) return
  requested.value = true
  loading.value = true
  error.value = false
  const request = new AbortController()
  active = request
  try {
    const { publicHttp } = await import('@/services/publicRequests.js')
    const { data } = await publicHttp.get(`${import.meta.env.VITE_API_BASE_URL}/posts`, {
      signal: request.signal, params: { page: 1 },
    })
    if (!Array.isArray(data?.data)) throw new Error('Invalid posts response')
    if (!request.signal.aborted) posts.value = data.data.slice(0, 3)
  } catch {
    if (!request.signal.aborted) error.value = true
  } finally {
    if (active === request) loading.value = false
  }
}

onMounted(() => {
  if (!('IntersectionObserver' in window) || !section.value || window.location.hash === '#blog') {
    void loadPosts()
    return
  }
  observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    void loadPosts()
  }, { rootMargin: '350px 0px' })
  observer.observe(section.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  active?.abort()
})
</script>
