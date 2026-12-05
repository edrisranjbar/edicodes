<template>
  <main class="reading-page" dir="rtl">
    <div class="reading-shell">
      <nav class="reading-crumb" aria-label="مسیر صفحه">
        <RouterLink to="/">ادیکدز</RouterLink><span aria-hidden="true">/</span>
        <RouterLink to="/blog">وبلاگ</RouterLink><span aria-hidden="true">/</span>
        <span aria-current="page">مقاله</span>
      </nav>
      <div v-if="loading" class="reading-message" role="status">در حال بارگذاری مقاله…</div>
      <div v-else-if="error" class="reading-message" role="alert">
        <h1>مقاله باز نشد</h1>
        <p>{{ error }}</p>
        <div><button type="button" @click="fetchPost(route.params.slug)">تلاش دوباره</button><RouterLink to="/blog">بازگشت به وبلاگ</RouterLink></div>
      </div>
      <article v-else class="reading-article">
        <header class="reading-hero">
          <RouterLink v-if="post.category?.slug" :to="{ name:'blog',query:{category:post.category.slug} }" class="reading-label">{{ post.category.name }}</RouterLink>
          <span v-else class="reading-label">مقاله</span>
          <h1>{{ post.title }}</h1>
          <p v-if="post.summary" class="reading-intro">{{ post.summary }}</p>
          <div class="reading-meta">
            <time v-if="post.published_at" :datetime="post.published_at">{{ formatDate(post.published_at) }}</time>
            <span v-if="readMinutes">حدود {{ readMinutes.toLocaleString('fa-IR') }} دقیقه مطالعه</span>
          </div>
        </header>
        <figure v-if="post.image && !imageError" class="reading-cover">
          <img :src="post.image" alt="" fetchpriority="high" decoding="async" @error="imageError = true">
        </figure>
        <div class="reading-grid" :class="{'has-toc':sections.length > 1}">
          <aside v-if="sections.length > 1" class="reading-index">
            <details :open="tocInitiallyOpen">
              <summary>در این مقاله</summary>
              <nav aria-label="فهرست بخش‌های مقاله">
                <a v-for="section in sections" :key="section.id" :href="'#' + encodeURIComponent(section.id)">{{ section.label }}</a>
              </nav>
            </details>
          </aside>
          <div class="reading-column">
            <div ref="articleBody" class="blog-content" v-html="post.content"></div>
            <div id="pos-article-display-119873"></div>
            <div class="reading-support">
              <strong>از خواندن این مقاله لذت بردید؟</strong>
              <RouterLink to="/donation">حمایت از محتوای رایگان</RouterLink>
            </div>
            <footer class="reading-footer">
              <RouterLink to="/blog">← همه مقاله‌ها</RouterLink>
              <div aria-label="اشتراک‌گذاری">
                <a :href="`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(currentUrl)}`" target="_blank" rel="noopener noreferrer">لینکدین</a>
                <a :href="`https://t.me/share/url?url=${encodeURIComponent(currentUrl)}&text=${encodeURIComponent(post.title)}`" target="_blank" rel="noopener noreferrer">تلگرام</a>
                <a :href="`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(currentUrl)}`" target="_blank" rel="noopener noreferrer">ایکس</a>
              </div>
            </footer>
            <CommentSection v-if="post.id" :key="post.id" :post-id="post.id"/>
          </div>
        </div>
      </article>
    </div>
  </main>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { publicHttp } from '@/services/publicRequests.js';
import CommentSection from '../components/CommentSection.vue';
import { searchMeta } from '../utils/searchMeta';

const route = useRoute();
const router = useRouter();
const post = ref({
  title: '',
  summary: '',
  meta_title: '',
  meta_description: '',
  content: '',
  published_at: null,
  category: null,
  image: ''
});
const loading = ref(true);
const error = ref(null);
const imageError = ref(false)
const articleBody = ref(null)
const sections = ref([])
const tocInitiallyOpen = window.matchMedia('(min-width: 821px)').matches
const readMinutes = ref(0)
const currentUrl = computed(() => new URL(route.path, window.location.origin).href)

watch([articleBody, () => post.value.id], async () => {
  await nextTick()
  if (!articleBody.value) { sections.value = []; readMinutes.value = 0; return }
  const body = articleBody.value
  const words = body.textContent.trim().split(/\s+/).filter(Boolean).length
  readMinutes.value = words ? Math.max(1, Math.ceil(words / 200)) : 0
  const taken = new Set([...body.querySelectorAll('[id]')].map(element => element.id))
  sections.value = [...body.querySelectorAll('h2')].filter(heading => heading.textContent.trim()).map((heading,index) => {
    if (!heading.id) {
      let id = 'reading-section-' + (index + 1)
      while (taken.has(id)) id += '-a'
      heading.id = id
      taken.add(id)
    }
    return {id:heading.id, label:heading.textContent.trim()}
  }).slice(0, 16)
  if (route.hash) {
    let target
    try { target = document.getElementById(decodeURIComponent(route.hash.slice(1))) } catch { /* malformed hash */ }
    if (target && body.contains(target)) target.scrollIntoView()
  }
}, { flush:'post' })


const updateSeoMeta = (postData) => {
  searchMeta({
    path: route.path,
    title: `${postData.meta_title || postData.title} | ادیکدز`,
    description: postData.meta_description || postData.summary || undefined,
    type: 'article',
  });
};

const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const options = { year: 'numeric', month: 'long', day: 'numeric' };
  // Convert to Persian date format
  return new Intl.DateTimeFormat('fa-IR', options).format(date);
};

let postRequest = 0;
let articleRequest;
onBeforeUnmount(() => {
  postRequest++;
  articleRequest?.abort();
});
const fetchPost = async (slug) => {
  articleRequest?.abort();
  articleRequest = new AbortController();
  const { signal } = articleRequest;
  const request = ++postRequest;
  const isCurrent = () => request === postRequest && route.name === 'post' && route.params.slug === slug;
  try {
    loading.value = true;
    error.value = null;
    imageError.value = false;

    const response = await publicHttp.get(`${import.meta.env.VITE_API_BASE_URL}/posts/slug/${encodeURIComponent(slug)}`, { signal });

    if (!isCurrent()) return;

    // Check if response has data property (Laravel API Resource format)
    if (response.data && response.data.data) {
      // Extract the post data from the nested data property
      post.value = response.data.data;

      updateSeoMeta(post.value);
      void recordPageView(post.value.id);
    } else {
      error.value = 'خطا در دریافت اطلاعات';
      loading.value = false;
      return;
    }

    loading.value = false;
  } catch (err) {
    if (!isCurrent()) return;
    console.error('Error fetching post:', err);

    // Check if it's a 404 error
    if (err.response && err.response.status === 404) {
      searchMeta({ path: route.path, title: 'مطلب پیدا نشد | ادیکدز', noindex: true });
      error.value = 'مطلب مورد نظر پیدا نشد.';
      loading.value = false;
      return;
    }

    error.value = 'دریافت مطلب ممکن نشد. اتصال را بررسی کنید و دوباره تلاش کنید.';
    loading.value = false;
  }
};

// Record page view
const recordPageView = async (postId) => {
  try {
    await axios.post(`${import.meta.env.VITE_API_BASE_URL}/posts/${postId}/view`, null, { timeout: 4000 });
  } catch (err) {
    console.error('Error recording page view:', err);
  }
};

// Re-fetch when the slug changes
watch(() => route.params.slug, (newSlug) => {
  if (newSlug) {
    fetchPost(newSlug);
  }
});

onMounted(async () => {
  if (route.params.slug) {
    await fetchPost(route.params.slug);
  } else {
    router.push('/blog');
  }
});
</script>

<style scoped>
.reading-page{min-height:75vh;background:#0b1220;color:#edf4ff;padding:5.25rem 1.15rem 4rem}
.reading-shell{max-width:70rem;margin:auto}.reading-crumb{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;color:#b8c6df;margin-bottom:1.05rem;font-size:.88rem}.reading-crumb a{display:inline-flex;align-items:center;min-height:44px;color:#c1d9ff}
.reading-hero{padding:clamp(1.25rem,4vw,3rem);border:1px solid #293852;border-radius:1.4rem;background:radial-gradient(ellipse at 2% 0%,#263d63,transparent 58%),#121e31}
.reading-label{display:inline-flex;align-items:center;min-height:38px;background:#3a3125;color:#ffdfaa;padding:.25rem .75rem;border-radius:99px;font-size:.84rem;font-weight:650}
.reading-hero h1{max-width:59rem;font-size:clamp(1.75rem,4.3vw,3.55rem);line-height:1.5;font-weight:850;margin:.65rem 0 .45rem;overflow-wrap:anywhere}
.reading-intro{max-width:44rem;font-size:clamp(1rem,1.7vw,1.2rem);line-height:2;color:#c8d6ed;margin:.7rem 0}
.reading-meta{display:flex;flex-wrap:wrap;gap:.55rem 1.25rem;color:#c2d1e8;font-size:.88rem;margin-top:.85rem}
.reading-cover{max-width:64rem;margin:1.2rem auto 0;border-radius:1.15rem;overflow:hidden;background:#142843}
.reading-cover img{aspect-ratio:16/8;width:100%;height:auto;object-fit:cover}
.reading-grid{max-width:46rem;margin:1.75rem auto}.reading-grid.has-toc{max-width:66rem;display:grid;grid-template-columns:minmax(0,1fr) minmax(12rem,15.5rem);gap:clamp(1.15rem,4vw,3rem);align-items:start}
.reading-index{grid-column:2;grid-row:1;position:sticky;top:5.1rem;background:#111b2c;border:1px solid #293852;border-radius:.9rem;padding:.7rem .9rem}
.reading-index summary{color:#ffdc9c;font-weight:750;cursor:pointer;min-height:44px;line-height:44px}
.reading-index nav{max-height:min(46vh,27rem);overflow:auto;display:grid;gap:.25rem}.reading-index nav a{padding:.45rem .2rem;color:#c7d7ef;font-size:.85rem;line-height:1.65;overflow-wrap:anywhere}.reading-index nav a:hover{color:#ffdc9c}
.reading-column{min-width:0;grid-column:1;grid-row:1}
.blog-content{font-size:clamp(1rem,1.55vw,1.13rem);line-height:2.05;color:#d0def0;overflow-wrap:anywhere}
.blog-content :deep(h2),.blog-content :deep(h3){color:#f0f5ff;font-weight:800;line-height:1.6;margin:1.85em 0 .55em;scroll-margin-top:5.5rem}
.blog-content :deep(h2){font-size:1.45em}.blog-content :deep(h3){font-size:1.22em}.blog-content :deep(p){margin:0 0 1.1em}
.blog-content :deep(ul),.blog-content :deep(ol){padding-inline-start:1.55em;margin-bottom:1.1em}.blog-content :deep(ul){list-style:disc}.blog-content :deep(ol){list-style:decimal}
.blog-content :deep(pre){direction:ltr;text-align:left;background:#101b2c;border:1px solid #304461;border-radius:.7rem;overflow:auto;padding:1rem;margin:1.1rem 0;white-space:pre}
.blog-content :deep(a){color:#afcbff;text-decoration:underline;text-underline-offset:.2em}
.blog-content :deep(blockquote){border-inline-start:3px solid #ffcb78;padding:.65rem 1rem;margin:1rem 0;background:#142238}
.blog-content :deep(img){max-width:100%;height:auto;border-radius:.6rem}
.blog-content :deep(table){display:block;max-width:100%;overflow:auto;margin:1rem 0;border-collapse:collapse}.blog-content :deep(td),.blog-content :deep(th){padding:.55rem;border:1px solid #354969;text-align:start}
.reading-support,.reading-footer{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.55rem;align-items:center;margin-top:1.5rem;padding:1rem;background:#111b2c;border:1px solid #293852;border-radius:.75rem}
.reading-footer>div,.reading-message>div{display:flex;flex-wrap:wrap;gap:.8rem}
.reading-support a,.reading-footer a,.reading-message a{display:inline-flex;min-height:44px;align-items:center;color:#b9d1ff}
.reading-message{display:grid;justify-items:center;gap:.7rem;text-align:center;padding:2rem;border:1px solid #293852;border-radius:1rem;background:#111b2c}.reading-message h1{font-size:1.5rem;font-weight:750}.reading-message button{min-height:44px;color:#212020;background:#ffcb78;border-radius:.6rem;padding:.5rem .85rem;font-weight:700}
a:focus-visible,summary:focus-visible,button:focus-visible{outline:2px solid #ffcb78;outline-offset:3px}
@media(max-width:820px){.reading-grid.has-toc{display:flex;flex-direction:column;max-width:46rem}.reading-index{width:100%;position:static}.reading-column{width:100%}.reading-cover img{aspect-ratio:16/9}}
</style>
