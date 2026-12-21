import { readFileSync } from 'node:fs'
import { parse } from 'vue/compiler-sfc'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faLinkedin } from '@fortawesome/free-brands-svg-icons'
import { faBook } from '@fortawesome/free-solid-svg-icons'

// The same index serves every route. Keep the preview inert on deep links.
export default function homePreview() {
  return {
    name: 'home-preview',
    apply: 'build',
    async transformIndexHtml(html) {
      const file = new URL('../src/components/HeroSection.vue', import.meta.url)
      const { descriptor } = parse(readFileSync(file, 'utf8'))
      const app = createSSRApp({ template: descriptor.template.content })
      app.component('font-awesome-icon', ({ icon }) =>
        h(FontAwesomeIcon, { icon: icon === 'book' ? faBook : faLinkedin }))
      app.component('router-link', {
        props: ['to'],
        setup(props, { slots }) {
          return () => h('a', { href: props.to }, slots.default())
        },
      })
      const hero = await renderToString(app)
      return html.replace('<!-- home-preview -->', () => `
        <template id="home-preview"><div class="pt-16 font-vazir text-white" dir="rtl">${hero}</div></template>
        <script>
          const preview = document.getElementById('home-preview')
          if (location.pathname === '/') document.getElementById('app').append(preview.content)
          preview.remove()
        </script>`)
    },
  }
}
