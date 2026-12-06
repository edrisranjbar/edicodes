<template>
  <section
    ref="panel"
    aria-labelledby="post-seo-title"
    tabindex="-1"
    dir="rtl"
    lang="fa"
    class="min-w-0 scroll-mt-24 rounded-lg border border-white/10 bg-black/50 p-4 font-vazir focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
  >
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id="post-seo-title" class="text-lg font-bold text-white">تحلیل سئو و خوانایی</h2>
        <p class="mt-1 text-sm leading-7 text-white/70">
          این بررسی‌ها پیشنهاد ویرایشی‌اند؛ رتبه، ایندکس یا نمایش در پاسخ‌های هوش مصنوعی را پیش‌بینی نمی‌کنند.
        </p>
      </div>
      <p class="rounded-md border border-white/10 bg-white/5 px-3 py-1 text-sm text-white/80">
        {{ fa.format(readyCount) }} از {{ fa.format(applicableCount) }} بررسی آماده
      </p>
    </header>

    <div class="mt-5 grid min-w-0 gap-4 xl:grid-cols-2">
      <div class="min-w-0 rounded-lg border border-white/10 bg-black/30 p-4">
        <h3 class="text-sm font-bold text-white">پیش‌نمایش تقریبی نتیجهٔ جست‌وجو</h3>
        <p class="mt-3 break-all text-left text-xs text-white/65" dir="ltr">
          {{ analysis.snippet.url }}
        </p>
        <p class="mt-2 break-words text-base font-bold text-blue-300">
          {{ analysis.snippet.title || 'عنوان اینجا نمایش داده می‌شود' }}
        </p>
        <p class="mt-1 break-words text-sm leading-7 text-white/75">
          {{ analysis.snippet.description || 'توضیحات متا یا خلاصه را وارد کنید.' }}
        </p>
      </div>
      <div class="min-w-0 rounded-lg border border-white/10 bg-black/30 p-4">
        <label for="post-seo-keyphrase" class="block text-sm font-bold text-white">
          عبارت تمرکز <span class="font-normal text-white/65">(اختیاری)</span>
        </label>
        <input
          id="post-seo-keyphrase"
          v-model="keyphrase"
          type="text"
          dir="auto"
          maxlength="120"
          autocomplete="off"
          aria-describedby="post-seo-keyphrase-help"
          placeholder="مثلاً: نقشه ذهنی در LifeOS"
          class="mt-2 w-full min-w-0 rounded-lg border border-white/15 bg-black/20 px-3 py-2 text-sm text-white outline-none focus:border-primary"
        />
        <p id="post-seo-keyphrase-help" class="mt-2 text-xs leading-6 text-white/70">
          این عبارت روی سایت منتشر یا همراه مطلب ذخیره نمی‌شود. از تکرار غیرطبیعی آن خودداری کنید.
        </p>
        <p class="mt-2 text-xs leading-6 text-white/70">
          {{ fa.format(analysis.metrics.bodyWords) }} واژه در متن، {{ fa.format(analysis.metrics.internalPosts) }}
          پیوند به مطالب دیگر، {{ fa.format(analysis.metrics.externalLinks) }} پیوند بیرونی
        </p>
      </div>
    </div>

    <ul class="mt-5 divide-y divide-white/10" aria-label="بررسی‌های سئو و خوانایی">
      <li v-for="check in analysis.checks" :key="check.id" class="flex items-start gap-3 py-3">
        <span
          class="mt-0.5 min-w-20 shrink-0 rounded border px-2 py-0.5 text-center text-xs leading-5"
          :class="statusInfo[check.status].classes"
        >
          {{ statusInfo[check.status].label }}
        </span>
        <div class="min-w-0">
          <h3 class="text-sm font-bold text-white">{{ check.label }}</h3>
          <p class="mt-1 break-words text-sm leading-6 text-white/70">{{ check.detail }}</p>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, ref, shallowRef, watch } from 'vue'
import { analyzePostSeo, readArticleFacts } from './postSeoAnalysis.js'

const props = defineProps({
  post: { type: Object, required: true },
  postId: { type: [String, Number], default: '' },
})
const keyphrase = ref('')
const panel = ref(null)
const body = shallowRef(readArticleFacts(props.post.content))
const fa = new Intl.NumberFormat('fa-IR')

const statusInfo = {
  good: { label: 'آماده', classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' },
  review: { label: 'بازبینی', classes: 'border-amber-500/30 bg-amber-500/10 text-amber-200' },
  missing: { label: 'ناقص', classes: 'border-rose-500/30 bg-rose-500/10 text-rose-300' },
  optional: { label: 'اختیاری', classes: 'border-white/10 bg-white/5 text-white/70' },
}

watch(() => props.postId, () => { keyphrase.value = '' })
watch(
  () => props.post.content,
  (value, _, onCleanup) => {
    const timer = setTimeout(() => { body.value = readArticleFacts(value) }, 180)
    onCleanup(() => clearTimeout(timer))
  },
)

const analysis = computed(() => analyzePostSeo(props.post, body.value, keyphrase.value))
const applicableCount = computed(() => analysis.value.checks.filter(({ status }) => status !== 'optional').length)
const readyCount = computed(() => analysis.value.checks.filter(({ status }) => status === 'good').length)

function show() {
  panel.value?.focus({ preventScroll: true })
  panel.value?.scrollIntoView({ block: 'start' })
}
defineExpose({ show })
</script>
