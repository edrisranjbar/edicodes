<template>
  <main class="analytics-page" dir="rtl" :aria-busy="loading">
    <header class="analytics-header">
      <div>
        <p class="eyebrow">نمای کلی عملکرد</p>
        <h1>آمار بازدید</h1>
        <p>مخاطبان از کجا می‌آیند و کدام مقاله‌ها آن‌ها را به آی‌تدبیر می‌رسانند؟</p>
      </div>
      <button class="refresh" @click="fetchAnalytics" :disabled="loading">
        {{ loading ? 'در حال دریافت…' : 'به‌روزرسانی آمار' }}
      </button>
    </header>
    <div class="period-bar">
      <div class="periods" aria-label="بازه زمانی">
        <button
          v-for="period in periods"
          :key="period.value"
          :aria-pressed="selectedPeriod === period.value"
          :class="{ active: selectedPeriod === period.value }"
          @click="selectedPeriod = period.value"
        >
          {{ period.label }}
        </button>
      </div>
      <span v-if="analytics.period"
        >{{ date(analytics.period.start) }} تا {{ date(analytics.period.end) }}</span
      >
    </div>
    <div v-if="error" class="error" role="alert">
      {{ error }} <button @click="fetchAnalytics">تلاش دوباره</button>
    </div>
    <p v-if="loading" class="loading" role="status">در حال دریافت آمار بازه انتخابی…</p>
    <template v-else-if="!error">
      <p v-if="!reach" class="method-note" role="status">
        برای این بازه داده‌ای از شمارش جدید مرورگرها نداریم. آمار قبلی در بخش جزئیات نمایش داده
        می‌شود.
      </p>
      <div class="metrics">
        <article v-for="metric in metrics" :key="metric.label">
          <span class="metric-icon"><font-awesome-icon :icon="metric.icon" /></span>
          <p>{{ metric.label }}</p>
          <strong>{{ metric.display }}</strong
          ><small>{{ metric.help }}</small>
        </article>
      </div>
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>
              {{ reach ? 'روند روزانهٔ بازدیدکنندگان یکتا' : 'روند بازدید روزانه (آمار قبلی)' }}
            </h2>
            <p v-if="reach">
              هدف روزانه: {{ number(DAILY_REACH_GOAL) }} مرورگر یکتا. میانگین بر اساس روزهای ثبت‌شده
              است.
            </p>
            <p v-else>تعداد بازدید صفحات و برآورد بازدیدکننده بر اساس روش قبلی.</p>
          </div>
          <span v-if="reach && reach.goalPercent !== null" class="badge">
            {{ percent(reach.goalPercent) }} از هدف روزانه
          </span>
          <span v-else class="badge">{{ number(days.length) }} روز</span>
        </div>
        <p v-if="!(reach ? reach.days.length : Number(analytics.totalViews))" class="empty">
          در این بازه بازدیدی ثبت نشده است.
        </p>
        <div v-else class="chart">
          <LineChart
            :data="chartData"
            :options="chartOptions"
            aria-label="روند روزانه؛ داده‌ها در جدول جزئیات روزانه نیز آمده‌اند."
          />
        </div>
      </section>

      <template v-if="reach">
        <div class="insights">
          <section class="panel">
            <div class="panel-heading">
              <div>
                <h2>منابع ورودی</h2>
                <p>مرورگرهای یکتا برای هر منبع. یک مرورگر ممکن است در چند منبع شمرده شود.</p>
              </div>
            </div>
            <p v-if="!reach.sources.length" class="empty">منبع ورودی ثبت نشده است.</p>
            <ul v-else class="breakdown-list">
              <li v-for="row in reach.sources" :key="row.source">
                <span>{{ sourceLabel(row.source) }}</span>
                <strong>{{ number(row.visitors) }}</strong>
              </li>
            </ul>
          </section>
          <section class="panel">
            <div class="panel-heading">
              <div>
                <h2>ارجاع به آی‌تدبیر</h2>
                <p>تعداد کلیک روی لینک آی‌تدبیر؛ این عدد فرم ثبت‌شده یا مشتری نیست.</p>
              </div>
            </div>
            <strong class="insight-value">{{ displayCount(reach.outboundClicks) }}</strong>
            <p>مقاله‌های دارای کلیک در جدول زیر مشخص‌اند.</p>
          </section>
        </div>

        <section class="panel">
          <div class="panel-heading">
            <div>
              <h2>عملکرد مقاله‌ها</h2>
              <p>مرتب‌شده بر اساس مرورگرهای یکتا؛ برای ویرایش روی عنوان کلیک کنید.</p>
            </div>
          </div>
          <p v-if="!reach.topPosts.length" class="empty">
            در این بازه بازدیدی برای مقاله‌ها ثبت نشده است.
          </p>
          <div v-else class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">مقاله</th>
                  <th scope="col">مرورگر یکتا</th>
                  <th scope="col">کلیک آی‌تدبیر</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="post in reach.topPosts" :key="post.id">
                  <td>
                    <router-link :to="`/admin/posts/edit/${post.id}`">{{ post.title }}</router-link>
                  </td>
                  <td>{{ displayCount(post.visitors) }}</td>
                  <td>{{ displayCount(post.outboundClicks) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </template>

    <section class="panel gsc" aria-labelledby="gsc-title" :aria-busy="searchLoading">
      <div class="panel-heading">
        <div>
          <h2 id="gsc-title">جست‌وجوی گوگل (Search Console)</h2>
          <p>کلیک و نمایش در نتایج جست‌وجوی وب گوگل، جدا از شمارش بازدیدکنندگان سایت.</p>
        </div>
        <button type="button" class="refresh" :disabled="searchLoading" @click="fetchSearchConsole">
          تازه‌سازی آمار گوگل
        </button>
      </div>
      <p v-if="searchLoading" class="loading" role="status">در حال دریافت آمار گوگل…</p>
      <p v-else-if="searchError" class="method-note" role="status">{{ searchError }}</p>
      <p v-else-if="search?.status === 'not_configured'" class="method-note">
        اتصال Search Console هنوز در سرور تنظیم نشده است. آمار بازدید سایت همچنان قابل استفاده است.
      </p>
      <template v-else-if="search?.status === 'ready'">
        <p class="search-period">
          {{ date(search.period?.start) }} تا {{ date(search.period?.end) }} به وقت ساحل غربی
          آمریکا. فقط دادهٔ نهایی گوگل؛ ممکن است چند روز تأخیر داشته باشد.
        </p>
        <p v-if="!search.daily?.length && !search.totals?.impressions" class="empty">
          گوگل برای این بازه دادهٔ نهایی برنگرداند. بازهٔ طولانی‌تر را امتحان کنید.
        </p>
        <template v-else>
          <dl class="search-totals">
            <div>
              <dt>کلیک‌ها</dt>
              <dd>{{ displayCount(search.totals?.clicks) }}</dd>
            </div>
            <div>
              <dt>نمایش‌ها</dt>
              <dd>{{ displayCount(search.totals?.impressions) }}</dd>
            </div>
            <div>
              <dt>نرخ کلیک</dt>
              <dd>{{ searchCtr(search.totals) }}</dd>
            </div>
            <div>
              <dt>میانگین جایگاه</dt>
              <dd>{{ displayCount(search.totals?.position) }}</dd>
            </div>
          </dl>
          <div v-if="search.daily?.length > 1" class="chart search-chart">
            <LineChart
              :data="searchChartData"
              :options="chartOptions"
              aria-label="روند کلیک‌های جست‌وجوی گوگل"
            />
          </div>
          <div class="search-tables">
            <section v-for="group in searchGroups" :key="group.key">
              <h3>{{ group.label }}</h3>
              <p v-if="!group.rows.length">گوگل داده‌ای برای این بخش برنگرداند.</p>
              <div v-else class="table-scroll" tabindex="0" role="region" :aria-label="group.label">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{{ group.column }}</th>
                      <th scope="col">کلیک</th>
                      <th scope="col">نمایش</th>
                      <th scope="col">نرخ کلیک</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="row in group.rows" :key="row[group.key]">
                      <td>
                        <bdi :dir="group.key === 'page' ? 'ltr' : 'auto'">{{ row[group.key] }}</bdi>
                      </td>
                      <td>{{ displayCount(row.clicks) }}</td>
                      <td>{{ displayCount(row.impressions) }}</td>
                      <td>{{ searchCtr(row) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
          <p class="method-note">
            گوگل ممکن است بعضی جست‌وجوها را نمایش ندهد؛ مجموع ردیف‌ها لزوماً با آمار کل برابر نیست.
          </p>
        </template>
      </template>
    </section>
    <template v-if="!loading && !error">
      <h2 class="diagnostics-title">جزئیات بازدید صفحات و آمار قبلی</h2>
      <section v-if="reach" class="panel">
        <h2>بازدید صفحات (روش جدید)</h2>
        <strong class="insight-value">{{ displayCount(reach.viewEvents) }}</strong>
        <p>شمار باز شدن صفحه‌ها، شامل بازدیدهای تکراری. این عدد با شمار مرورگرهای یکتا فرق دارد.</p>
      </section>
      <div class="insights">
        <section class="panel">
          <h2>پربازدیدترین روز (آمار قبلی)</h2>
          <strong class="insight-value">{{ peak.views ? date(peak.date) : '—' }}</strong>
          <p>{{ number(peak.views) }} بازدید در این روز</p>
        </section>
        <section class="panel">
          <h2>روزهای دارای بازدید (آمار قبلی)</h2>
          <strong class="insight-value"
            >{{ number(activeDays) }} <small>از {{ number(days.length) }} روز</small></strong
          >
          <p>تعداد روزهایی که حداقل یک بازدید ثبت شده است</p>
        </section>
      </div>
      <section v-for="table in tables" :key="table.title" class="panel">
        <div class="panel-heading">
          <div>
            <h2>{{ table.title }}</h2>
            <p>{{ table.description }}</p>
          </div>
          <span class="badge">۵ مورد برتر</span>
        </div>
        <p v-if="!table.rows.length" class="empty">داده‌ای برای این بازه وجود ندارد.</p>
        <div v-else class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>عنوان / مسیر</th>
                <th>بازدید</th>
                <th>بازدیدکننده یکتا</th>
                <th>سهم از کل بازدید سایت</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in table.rows" :key="row.id ?? row.path">
                <td>
                  <router-link v-if="row.id" :to="`/admin/posts/edit/${row.id}`">{{
                    row.title
                  }}</router-link
                  ><span v-else dir="ltr" class="page-path">{{ row.path }}</span
                  ><small v-if="row.category">{{ row.category.name }}</small>
                </td>
                <td>{{ number(row.views_count) }}</td>
                <td>{{ number(row.unique_visitors_count ?? row.unique_visitors) }}</td>
                <td>
                  <div class="share">
                    <span>{{ number(share(row.views_count)) }}٪</span>
                    <div><i :style="{ width: share(row.views_count) + '%' }" /></div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="panel">
        <div class="panel-heading">
          <div>
            <h2>جزئیات روزانه</h2>
            <p>
              جمع بازدیدکنندگان یکتای روزانه برابر تعداد یکتای کل بازه نیست. خط تیره یعنی دادهٔ روش
              جدید موجود نیست.
            </p>
          </div>
          <button class="refresh" @click="exportCsv" :disabled="!days.length">دریافت CSV</button>
        </div>
        <div class="table-scroll daily-table">
          <table>
            <thead>
              <tr>
                <th>تاریخ</th>
                <th>بازدید صفحات (قدیمی)</th>
                <th>برآورد بازدیدکننده (قدیمی)</th>
                <th>بازدید صفحات (جدید)</th>
                <th>مرورگر یکتا (جدید)</th>
                <th>بازدید به‌ازای هر بازدیدکنندهٔ تخمینی</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="day in [...days].reverse()" :key="day.date">
                <td>{{ date(day.date) }}</td>
                <td>{{ number(day.views) }}</td>
                <td>{{ number(day.unique_visitors) }}</td>
                <td>{{ displayCount(reachByDay.get(day.date)?.views) }}</td>
                <td>{{ displayCount(reachByDay.get(day.date)?.visitors) }}</td>
                <td>
                  {{ displayCount(day.unique_visitors ? day.views / day.unique_visitors : null) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <p class="method-note">
        عدد روش جدید بر اساس شناسهٔ مرورگر است، نه تعداد افراد. برآورد قدیمی از IP و اطلاعات مرورگر
        به دست می‌آید و با روش جدید جمع نمی‌شود. تاریخ‌های آمار سایت بر اساس ساعت تهران هستند.
      </p>
    </template>
  </main>
</template>

<script setup>
defineOptions({ name: 'AnalyticsPage' })
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import axios from 'axios'
import { API_URL } from '@/config'
import { DAILY_REACH_GOAL, normalizeCount, readReach } from './analyticsData.js'
import { Line as LineChart } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler)
const analytics = ref({})
const loading = ref(true)
const error = ref('')
const search = ref(null)
const searchLoading = ref(true)
const searchError = ref('')
const selectedPeriod = ref('month')
const periods = [
  { label: 'امروز', value: 'today' },
  { label: '۷ روز', value: 'week' },
  { label: '۳۰ روز', value: 'month' },
  { label: '۳۶۵ روز', value: 'year' },
]
const number = (value) =>
  new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 }).format(Number(value) || 0)
const displayCount = (value) => (normalizeCount(value) === null ? '—' : number(value))
const percent = (value) => (normalizeCount(value) === null ? '—' : `${number(value)}٪`)
const sourceLabels = {
  direct: 'مستقیم یا نامشخص',
  google: 'جست‌وجوی گوگل',
  telegram: 'تلگرام',
  youtube: 'یوتیوب',
  x: 'ایکس',
  linkedin: 'لینکدین',
  other: 'سایر منابع',
}
const sourceLabel = (label) => (Object.hasOwn(sourceLabels, label) ? sourceLabels[label] : label)
const date = (value) =>
  value
    ? new Intl.DateTimeFormat('fa-IR', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(value + 'T00:00:00Z'))
    : '—'
let controller
let requestId = 0
const fetchAnalytics = async () => {
  controller?.abort()
  controller = new AbortController()
  const id = ++requestId
  loading.value = true
  error.value = ''
  analytics.value = {}
  try {
    const response = await axios.get(`${API_URL}/admin/analytics`, {
      params: { period: selectedPeriod.value },
      signal: controller.signal,
      timeout: 12000,
      headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
    })
    if (id === requestId) analytics.value = response.data
  } catch (err) {
    if (id === requestId && !axios.isCancel(err))
      error.value = 'دریافت آمار ممکن نشد. اتصال خود را بررسی و دوباره تلاش کنید.'
  } finally {
    if (id === requestId) loading.value = false
  }
}

let searchController
let searchRequestId = 0
const fetchSearchConsole = async () => {
  searchController?.abort()
  searchController = new AbortController()
  const id = ++searchRequestId
  search.value = null
  searchLoading.value = true
  searchError.value = ''
  try {
    const { data } = await axios.get(`${API_URL}/admin/analytics/search-console`, {
      params: { period: selectedPeriod.value },
      signal: searchController.signal,
      timeout: 25000,
      headers: { Authorization: `Bearer ${localStorage.getItem('admin_token')}` },
    })
    if (id !== searchRequestId) return
    if (data?.status === 'ready' || data?.status === 'not_configured') search.value = data
    else searchError.value = 'آمار گوگل موقتاً قابل دریافت نیست. دوباره تلاش کنید.'
  } catch (err) {
    if (id === searchRequestId && !axios.isCancel(err))
      searchError.value = 'دریافت آمار گوگل ممکن نشد. دوباره تلاش کنید.'
  } finally {
    if (id === searchRequestId) searchLoading.value = false
  }
}
const searchCtr = (row) => {
  const ratio = normalizeCount(row?.ctr)
  return ratio === null ? '—' : percent(ratio * 100)
}
const searchGroups = computed(() => [
  {
    key: 'query',
    label: 'عبارت‌های جست‌وجوی برتر',
    column: 'عبارت',
    rows: search.value?.topQueries || [],
  },
  {
    key: 'page',
    label: 'صفحه‌های برتر در گوگل',
    column: 'صفحه',
    rows: search.value?.topPages || [],
  },
])
const days = computed(() => {
  if (!analytics.value.period) return []
  const rows = new Map((analytics.value.dailyViews || []).map((row) => [row.date, row]))
  const start = new Date(analytics.value.period.start + 'T00:00:00Z')
  const end = new Date(analytics.value.period.end + 'T00:00:00Z')
  const result = []
  for (let cursor = start; cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const key = cursor.toISOString().slice(0, 10)
    const row = rows.get(key)
    result.push({
      date: key,
      views: Number(row?.views) || 0,
      unique_visitors: Number(row?.unique_visitors) || 0,
    })
  }
  return result
})
const reach = computed(() => readReach(analytics.value))
const reachByDay = computed(() => new Map(reach.value?.days.map((day) => [day.date, day]) || []))
const metrics = computed(() => {
  const data = reach.value
  if (!data)
    return [
      {
        label: 'بازدیدکنندگان تخمینی (روش قبلی)',
        display: displayCount(analytics.value.uniqueVisitors),
        icon: 'users',
        help: 'برآورد قدیمی، نه تعداد افراد',
      },
      {
        label: 'بازدید کل بازه',
        display: displayCount(analytics.value.totalViews),
        icon: 'eye',
        help: 'شامل مطالب و صفحات سایت',
      },
    ]
  return [
    {
      label: 'بازدیدکنندگان یکتا',
      display: displayCount(data.totalVisitors),
      icon: 'users',
      help: 'مرورگرهای متمایز در بازه',
    },
    {
      label: 'میانگین روزانه',
      display: displayCount(data.average),
      icon: 'chart-line',
      help:
        data.goalPercent === null
          ? 'دادهٔ کافی نداریم'
          : `${percent(data.goalPercent)} از هدف روزانه`,
    },
    {
      label: 'بازدیدکنندگان جدید',
      display: percent(data.newPercent),
      icon: 'globe',
      help: `${displayCount(data.newVisitors)} جدید و ${displayCount(data.returningVisitors)} بازگشتی`,
    },
    {
      label: 'کلیک به آی‌تدبیر',
      display: displayCount(data.outboundClicks),
      icon: 'link',
      help: 'کلیک ثبت‌شده روی پیوند آی‌تدبیر',
    },
  ]
})
const peak = computed(() =>
  days.value.reduce((best, day) => (day.views > best.views ? day : best), { views: 0 }),
)
const activeDays = computed(() => days.value.filter((day) => day.views > 0).length)
const share = (count) =>
  Number(analytics.value.totalViews)
    ? Math.min(100, (Number(count) / Number(analytics.value.totalViews)) * 100)
    : 0
const tables = computed(() => [
  {
    title: 'پربازدیدترین مطالب (آمار قبلی)',
    description: 'مطالب برتر در بازه انتخابی؛ برای ویرایش روی عنوان کلیک کنید.',
    rows: analytics.value.topPosts || [],
  },
  {
    title: 'پربازدیدترین صفحات (آمار قبلی)',
    description: 'مسیرهای عمومی سایت، جدا از بازدید مطالب',
    rows: analytics.value.topPages || [],
  },
])
const makeSeries = (label, data, color, backgroundColor) => ({
  label,
  data,
  borderColor: color,
  backgroundColor,
  fill: true,
  tension: 0.25,
  pointRadius: data.length > 30 ? 0 : 3,
})
const chartData = computed(() => {
  const data = reach.value
  if (data)
    return {
      labels: data.days.map((row) => date(row.date)),
      datasets: [
        makeSeries(
          'مرورگرهای یکتا',
          data.days.map((row) => row.visitors),
          '#6ee7b7',
          '#6ee7b716',
        ),
      ],
    }
  return {
    labels: days.value.map((row) => date(row.date)),
    datasets: [
      makeSeries(
        'بازدیدها',
        days.value.map((row) => row.views),
        '#b7c4ff',
        '#b7c4ff16',
      ),
      makeSeries(
        'برآورد روش قبلی',
        days.value.map((row) => row.unique_visitors),
        '#6ee7b7',
        'transparent',
      ),
    ],
  }
})
const searchChartData = computed(() => {
  const rows = search.value?.daily || []
  return {
    labels: rows.map((row) => date(row.date)),
    datasets: [
      makeSeries(
        'کلیک جست‌وجوی گوگل',
        rows.map((row) => row.clicks),
        '#b7c4ff',
        '#b7c4ff16',
      ),
    ],
  }
})
const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'index', intersect: false },
  plugins: {
    legend: { labels: { color: '#d5dcee', font: { family: 'Vazirmatn' } } },
    tooltip: {
      rtl: true,
      callbacks: { label: (ctx) => `${ctx.dataset.label}: ${number(ctx.parsed.y)}` },
    },
  },
  scales: {
    y: {
      beginAtZero: true,
      ticks: { color: '#b9c2d7', precision: 0, callback: number },
      grid: { color: '#ffffff0d' },
    },
    x: { ticks: { color: '#b9c2d7', maxTicksLimit: 8, maxRotation: 0 }, grid: { display: false } },
  },
}
const exportCsv = () => {
  const csv =
    '\uFEFF' +
    [
      'date,views,unique_visitors,unique_browsers,new_view_events',
      ...days.value.map(
        (row) =>
          `${row.date},${row.views},${row.unique_visitors},${reachByDay.value.get(row.date)?.visitors ?? ''},${reachByDay.value.get(row.date)?.views ?? ''}`,
      ),
    ].join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `analytics-${analytics.value.period.start}-${analytics.value.period.end}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
watch(
  selectedPeriod,
  () => {
    void fetchAnalytics()
    void fetchSearchConsole()
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  controller?.abort()
  searchController?.abort()
})
</script>

<style scoped>
.analytics-page {
  color: #f3f5fc;
  max-width: 1440px;
  margin: auto;
}
.analytics-header,
.period-bar,
.panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.analytics-header {
  margin-bottom: 28px;
}
.analytics-header h1 {
  font-size: 28px;
  font-weight: 800;
  margin: 6px 0 10px;
}
.analytics-page p,
.method-note {
  color: #bcc6db;
  font-size: 13px;
  line-height: 1.9;
}
.analytics-header .eyebrow {
  color: #b7c4ff;
  font-size: 12px;
}
.refresh,
.periods button {
  padding: 10px 16px;
  border: 1px solid #52607a;
  border-radius: 10px;
  color: #dce4fb;
  background: #1c2538;
  font-size: 13px;
}
.refresh:disabled {
  opacity: 0.6;
  cursor: wait;
}
.period-bar {
  background: #151c2a;
  border: 1px solid #35415a;
  border-radius: 14px;
  padding: 12px;
  margin-bottom: 24px;
}
.period-bar > span {
  font-size: 12px;
  color: #c0cbe0;
}
.periods {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.periods button.active {
  background: #b7c4ff;
  color: #14203b;
  border-color: #b7c4ff;
  font-weight: 700;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}
.metrics article,
.panel {
  background: #151c2a;
  border: 1px solid #35415a;
  border-radius: 16px;
  padding: 24px;
}
.metric-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  background: #b7c4ff16;
  color: #c4d0ff;
  border-radius: 12px;
  margin-bottom: 18px;
}
.metrics strong {
  display: block;
  font-size: 32px;
  margin: 8px 0;
}
.metrics small {
  color: #aebcd4;
  font-size: 11px;
}
.panel {
  margin-bottom: 24px;
  min-width: 0;
}
.panel h2 {
  font-size: 17px;
  font-weight: 700;
}
.panel-heading {
  margin-bottom: 24px;
}
.panel-heading p {
  margin-top: 8px;
}
.badge {
  font-size: 12px;
  white-space: nowrap;
  color: #c4d0ff;
  background: #b7c4ff12;
  border-radius: 8px;
  padding: 7px 10px;
}
.chart {
  position: relative;
  min-width: 0;
  overflow: hidden;
  height: 330px;
}
.insights {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.insight-value {
  display: block;
  font-size: 24px;
  margin: 20px 0 8px;
  color: #c4d0ff;
}
.insight-value small {
  font-size: 14px;
  color: #c0cbe0;
}
.table-scroll {
  overflow: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: right;
  white-space: nowrap;
}
th {
  font-size: 12px;
  color: #b8c5dc;
  font-weight: 500;
  padding: 14px 12px;
  border-bottom: 1px solid #46516a;
}
td {
  padding: 18px 12px;
  font-size: 13px;
  border-bottom: 1px solid #2c374e;
}
td:first-child {
  white-space: normal;
  min-width: 180px;
  max-width: 440px;
  overflow-wrap: anywhere;
}
td a {
  color: #c4d0ff;
}
td small {
  display: block;
  color: #b9c5da;
  margin-top: 6px;
}
.page-path {
  display: inline-block;
}
.share {
  min-width: 120px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.share > div {
  height: 5px;
  background: #35425d;
  border-radius: 8px;
  flex: 1;
}
.share i {
  display: block;
  height: 5px;
  background: #b7c4ff;
  border-radius: 8px;
}
.daily-table {
  max-height: 400px;
}
.daily-table th {
  position: sticky;
  top: 0;
  background: #151c2a;
}
.error {
  padding: 20px;
  background: #402733;
  color: #ffd0d7;
  border: 1px solid #9b5a6b;
  border-radius: 12px;
  margin-bottom: 24px;
}
.error button {
  margin-right: 16px;
  text-decoration: underline;
}
.empty,
.loading {
  text-align: center;
  padding: 36px;
}
.breakdown-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.breakdown-list li {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid #2c374e;
  overflow-wrap: anywhere;
}
.breakdown-list li strong {
  color: #c4d0ff;
}
.diagnostics-title {
  margin: 8px 0 16px;
  font-size: 19px;
  font-weight: 700;
}
.search-period {
  margin-bottom: 16px;
}
.search-totals {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}
.search-totals div {
  padding: 14px;
  border: 1px solid #35415a;
  border-radius: 10px;
}
.search-totals dt {
  color: #bcc6db;
  font-size: 13px;
}
.search-totals dd {
  margin: 6px 0 0;
  font-size: 21px;
  font-weight: 700;
}
.search-chart {
  height: 230px;
  margin-bottom: 22px;
}
.search-tables {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  margin-bottom: 12px;
}
.search-tables > section {
  min-width: 0;
}
.search-tables h3 {
  font-weight: 700;
  font-size: 15px;
  margin-bottom: 8px;
}
.search-tables td:first-child {
  min-width: 115px;
}
.method-note {
  margin-bottom: 24px;
}
button:focus-visible,
a:focus-visible {
  outline: 3px solid #c4d0ff;
  outline-offset: 4px;
}
button:hover:not(:disabled) {
  filter: brightness(1.1);
}
@media (max-width: 1000px) {
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 600px) {
  .analytics-header,
  .period-bar,
  .panel-heading {
    align-items: flex-start;
    flex-direction: column;
  }
  .metrics {
    gap: 10px;
  }
  .metrics article,
  .panel {
    padding: 16px;
  }
  .metrics strong {
    font-size: 26px;
  }
  .search-totals {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .search-tables {
    grid-template-columns: minmax(0, 1fr);
  }
  .insights {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .chart {
    height: 270px;
  }
  .periods button {
    padding: 9px 12px;
  }
}
</style>
