<template>
  <main class="archive-layout" dir="rtl">
    <div class="archive-shell">
      <header class="archive-hero">
        <p class="archive-kicker">ادیکدز / وبلاگ</p>
        <h1>یادداشت‌ها و آموزش‌ها</h1>
        <p>آموزش توسعه وب، تجربه ساخت پروژه و خبرهای فناوری. موضوعی را انتخاب کنید یا مستقیم سراغ مقاله‌ای بروید که دنبالش هستید.</p>
        <form class="archive-search" role="search" @submit.prevent="handleSearch">
          <label for="archive-query" class="sr-only">جست‌وجو در مقاله‌ها</label>
          <input id="archive-query" v-model="searchQuery" type="search" placeholder="مثلاً لاراول یا REST API" enterkeyhint="search">
          <button type="submit">جست‌وجو</button>
        </form>
      </header>
      <section class="archive-content" aria-labelledby="archive-results">
        <div class="archive-top">
          <h2 id="archive-results">{{ activeSearch ? 'نتایج جست‌وجو' : 'همه مقاله‌ها' }}</h2>
          <button v-if="activeSearch || selectedCategory" type="button" class="archive-clear" @click="clearFilters">پاک‌کردن فیلترها</button>
        </div>
        <div class="archive-filters" role="group" aria-label="دسته‌بندی مقاله‌ها">
          <button type="button" :aria-pressed="!selectedCategory" @click="filterByCategory('')">همه</button>
          <button v-for="category in categories" :key="category.id" type="button"
            :aria-pressed="selectedCategory === category.slug" @click="filterByCategory(category.slug)">{{ category.name }}</button>
        </div>
        <p v-if="activeSearch" class="archive-query">عبارت جست‌وجو: <bdi>{{ activeSearch }}</bdi></p>
        <div v-if="loading" class="archive-message" role="status">در حال بارگذاری مطالب…</div>
        <div v-else-if="error" class="archive-message" role="alert">
          <h3>مقاله‌ها باز نشدند</h3>
          <p>اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.</p>
          <button type="button" @click="loadPosts">تلاش دوباره</button>
        </div>
        <div v-else-if="!posts.length" class="archive-message">
          <h3>مقاله‌ای پیدا نشد</h3>
          <p>عبارت کوتاه‌تری جست‌وجو کنید یا دسته‌بندی را تغییر دهید.</p>
          <button v-if="activeSearch || selectedCategory" type="button" @click="clearFilters">دیدن همه مقاله‌ها</button>
        </div>
        <div v-else class="archive-grid">
          <PostCard v-for="post in posts" :key="post.id" :post="post" />
        </div>
        <div v-if="!loading && !error && posts.length && hasMorePosts" class="archive-more">
          <p v-if="moreError" role="alert">مطالب بیشتر دریافت نشد. دوباره تلاش کنید.</p>
          <button type="button" :disabled="loadingMore" @click="loadMorePosts">{{ loadingMore ? 'در حال بارگذاری…' : 'مطالب بیشتر' }}</button>
        </div>
      </section>
    </div>
  </main>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PostCard from '@/components/PostCard.vue'
import { publicHttp } from '@/services/publicRequests.js'
import analyticsService from '@/services/analyticsService'

const route = useRoute()
const router = useRouter()
const apiBase = import.meta.env.VITE_API_BASE_URL
const posts = ref([])
const categories = ref([])
const loading = ref(true)
const loadingMore = ref(false)
const error = ref(false)
const moreError = ref(false)
const currentPage = ref(1)
const hasMorePosts = ref(false)
const searchQuery = ref('')
const activeSearch = ref('')
const selectedCategory = ref(typeof route.query.category === 'string' ? route.query.category : '')
let controller
let activeFilters = {}
const categoriesRequest = new AbortController()

async function fetchCategories() {
  try {
    const { data } = await publicHttp.get(`${apiBase}/categories`, { signal: categoriesRequest.signal })
    const list = data?.data ?? data
    if (Array.isArray(list)) categories.value = list
  } catch {
    // Listing remains usable without categories.
  }
}

async function fetchPosts(page, filters, signal) {
  const { data } = await publicHttp.get(`${apiBase}/posts`, { params: { page, ...filters }, signal })
  if (!Array.isArray(data?.data)) throw new Error('Invalid posts response')
  return data
}

async function loadPosts() {
  controller?.abort()
  const request = new AbortController()
  controller = request
  loading.value = true
  loadingMore.value = false
  error.value = false
  moreError.value = false
  currentPage.value = 1
  hasMorePosts.value = false
  activeFilters = {
    ...(activeSearch.value ? { search: activeSearch.value } : {}),
    ...(selectedCategory.value ? { category: selectedCategory.value } : {}),
  }
  try {
    const data = await fetchPosts(1, activeFilters, request.signal)
    if (request.signal.aborted) return
    posts.value = data.data
    hasMorePosts.value = data.meta?.current_page < data.meta?.last_page
  } catch {
    if (!request.signal.aborted) error.value = true
  } finally {
    if (controller === request) loading.value = false
  }
}

async function loadMorePosts() {
  if (loading.value || loadingMore.value || !hasMorePosts.value) return
  const request = controller
  const next = currentPage.value + 1
  loadingMore.value = true
  moreError.value = false
  try {
    const data = await fetchPosts(next, activeFilters, request.signal)
    if (request.signal.aborted) return
    const known = new Set(posts.value.map(post => post.id))
    posts.value = [...posts.value, ...data.data.filter(post => !known.has(post.id))]
    currentPage.value = next
    hasMorePosts.value = data.meta?.current_page < data.meta?.last_page
  } catch {
    if (!request.signal.aborted) moreError.value = true
  } finally {
    if (controller === request) loadingMore.value = false
  }
}

function applyFilters(search, category) {
  void router.push({ name:'blog', query:{ ...(search ? {search} : {}), ...(category ? {category} : {}) } })
}
const handleSearch = () => applyFilters(searchQuery.value.trim(), selectedCategory.value)
const filterByCategory = category => applyFilters(activeSearch.value, category)
const clearFilters = () => applyFilters('', '')
watch(() => [route.name, route.query.search, route.query.category], ([name, search, category]) => {
  if (name !== 'blog') return
  activeSearch.value = typeof search === 'string' ? search.trim() : ''
  searchQuery.value = activeSearch.value
  selectedCategory.value = typeof category === 'string' ? category : ''
  void loadPosts()
}, { immediate:true })
onMounted(() => {
  void fetchCategories()
  analyticsService.recordGenericPageView('/blog').catch(() => {})
})
onBeforeUnmount(() => {
  controller?.abort()
  categoriesRequest.abort()
})
</script>


<style scoped>
.archive-layout{min-height:75vh;background:#0b1220;color:#ebf3ff;padding:6rem 1.15rem 4rem}
.archive-shell{max-width:71rem;margin:auto}
.archive-hero{padding:clamp(1.35rem,5vw,3.8rem);border:1px solid #293852;border-radius:1.55rem;background:radial-gradient(ellipse at 5% 0%,#233a61,transparent 58%),#121e31}
.archive-kicker{font-size:.84rem;font-weight:650;color:#ffcb78;margin-bottom:.6rem}
.archive-hero h1{font-size:clamp(2rem,4.8vw,3.9rem);line-height:1.35;font-weight:850}
.archive-hero p:not(.archive-kicker){max-width:38rem;color:#c6d3e9;line-height:2;margin:.75rem 0 1.3rem}
.archive-search{display:flex;align-items:stretch;max-width:37rem;gap:.45rem}
.archive-search input{min-width:0;flex:1;background:#0b1424;border:1px solid #516887;border-radius:.65rem;color:#edf4ff;padding:.75rem .85rem;min-height:46px}
.archive-search input::placeholder{color:#aabbd6}
.archive-search button,.archive-more button,.archive-message button{min-height:44px;background:#ffcb78;color:#212020;border-radius:.65rem;padding:.65rem .95rem;font-weight:750}
.archive-content{margin-top:2rem}.archive-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.5rem}
.archive-top h2{font-size:1.38rem;font-weight:750}.archive-clear{color:#bed5ff;min-height:44px;text-decoration:underline;text-underline-offset:.2rem}
.archive-filters{display:flex;flex-wrap:wrap;gap:.45rem;margin:.75rem 0 1.25rem}
.archive-filters button{min-height:44px;padding:.45rem .8rem;border:1px solid #465d7c;border-radius:99px;color:#c9d8ee;background:#111b2c;font-size:.88rem}
.archive-filters button[aria-pressed="true"]{border-color:#ffcb78;background:#ffcb78;color:#212020;font-weight:750}
.archive-query{color:#bac8de;margin-bottom:1rem}
.archive-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}
.archive-message,.archive-more{display:grid;justify-items:center;gap:.65rem;padding:1.45rem;text-align:center;color:#c7d4e9}
.archive-message{border:1px dashed #465d7c;border-radius:1rem;background:#111b2c}.archive-message h3{color:#eaf1ff;font-weight:750;font-size:1.1rem}
.archive-more button:disabled{opacity:.65}
button:focus-visible,input:focus-visible{outline:2px solid #ffcb78;outline-offset:3px}
@media(max-width:850px){.archive-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:530px){.archive-grid{grid-template-columns:1fr}.archive-layout{padding-inline:1rem}.archive-search button{padding-inline:.65rem}}
</style>
