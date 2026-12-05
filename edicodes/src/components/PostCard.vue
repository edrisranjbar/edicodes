<template>
  <article class="post-card">
    <RouterLink :to="postRoute" class="post-image" :aria-label="post.title" tabindex="-1">
      <img v-if="post.image && !imageError" :src="post.image" alt="" loading="lazy" decoding="async" @error="imageError = true">
      <div v-else class="post-art" aria-hidden="true"><span></span><i></i><b></b></div>
    </RouterLink>
    <div class="post-card-copy">
      <div class="post-card-meta">
        <span>{{ post.category?.name || 'عمومی' }}</span>
        <time v-if="date" :datetime="post.published_at">{{ date }}</time>
      </div>
      <h3><RouterLink :to="postRoute">{{ post.title }}</RouterLink></h3>
      <p v-if="post.summary">{{ post.summary }}</p>
      <RouterLink :to="postRoute" class="post-card-cta" :aria-label="`خواندن مقاله: ${post.title}`">خواندن مقاله <span aria-hidden="true">←</span></RouterLink>
    </div>
  </article>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
const props = defineProps({ post: { type: Object, required: true } })
const imageError = ref(false)
watch(() => props.post.image, () => { imageError.value = false })
const postRoute = computed(() => ({ name:'post', params:{ slug:props.post.slug } }))
const formatter = new Intl.DateTimeFormat('fa-IR', { year:'numeric', month:'long', day:'numeric' })
const date = computed(() => {
  const value = new Date(props.post.published_at)
  return props.post.published_at && !Number.isNaN(value.valueOf()) ? formatter.format(value) : ''
})
</script>

<style scoped>
.post-card{display:flex;flex-direction:column;min-width:0;overflow:hidden;border:1px solid #293852;border-radius:1rem;background:#111b2c;color:#edf4ff}
.post-card:hover,.post-card:focus-within{border-color:#7796c4}
.post-image{display:block;position:relative;aspect-ratio:16/9;overflow:hidden;background:#142843}
.post-image img{display:block;width:100%;height:100%;object-fit:cover}
.post-art{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at 35% 20%,#284978,transparent 68%),linear-gradient(145deg,#192c49,#0c172d)}
.post-art span,.post-art i,.post-art b{position:absolute;display:block;width:28%;aspect-ratio:1;border:1px solid #80a7ed66;border-radius:18%;transform:rotate(33deg)}
.post-art i{width:36%;transform:rotate(52deg);border-color:#ffcb7866}
.post-art b{width:18%;transform:rotate(14deg);background:#78a8ff2b}
.post-card-copy{display:flex;flex:1;flex-direction:column;padding:1.05rem 1.15rem 1.15rem;gap:.65rem}
.post-card-meta{display:flex;align-items:center;justify-content:space-between;gap:.4rem;flex-wrap:wrap;color:#b6c7df;font-size:.75rem}
.post-card-meta span{color:#ffdc9c;font-weight:650;background:#3a3125;padding:.25rem .55rem;border-radius:99px}
h3{font-size:1.13rem;line-height:1.75;font-weight:750;overflow-wrap:anywhere}h3 a:hover{color:#afd0ff}
.post-card-copy p{color:#bac8de;font-size:.89rem;line-height:1.9;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere}
.post-card-cta{display:inline-flex;align-self:start;align-items:center;gap:.45rem;min-height:44px;margin-top:auto;color:#afcbff;font-size:.87rem;font-weight:700}
a:focus-visible{outline:2px solid #ffcb78;outline-offset:2px}
</style>
