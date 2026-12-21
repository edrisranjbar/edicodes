import './assets/css/fonts.css'
import './assets/css/tailwind.css'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { blogSeedKey, readBlogSeed } from './utils/blogSeed'

/* Import FontAwesome core */
import { library } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'

/* Import specific icons */
import { 
  faEnvelope, faHome, faHeart, faBook, faServer, faDatabase, faDiagramProject, 
  faCode, faBolt, faShield, faPhone, faLocationDot, faPaperPlane, faCreditCard, 
  faBars, faXmark as faTimes, faExclamationCircle, faCircleNotch, faCheckCircle, 
  faInfoCircle, faGlobe, faArrowLeft, faRocket, faSearch, faCalendar, faChevronDown, 
  faTachometerAlt, faNewspaper, faPlusCircle, faFolder, faPlus, faEdit, faTrashAlt, 
  faEye, faMagic, faSave, faLock, faSignOutAlt, faFolderPlus, faRss, faDonate, faCog,
  faChartLine, faUsers, faDownload, faGraduationCap, faList, faBan, faCheck,
  faUserGraduate, faClock, faMoneyBillWave, faUndo, faTrash, faArrowRight,
  faCommentSlash, faRedo, faUser, faComments, faReply,
  // Block editor icons
  faBold, faItalic, faUnderline, faHeading, faParagraph, faListUl, faListOl, 
  faAlignLeft, faAlignCenter, faAlignRight, faAlignJustify, faQuoteRight, faMinus, 
  faImage, faLink, faUnlink,
  // Block menu icons
  faVideo, faMusic, faTable,
  // File uploader icon
  faCloudUploadAlt, faUpload,
  faFileLines,
  faSignal, faStar, faFolderOpen,
  // Additional icons for course detail
  faArchive, faSeedling, faCircle, faExclamationTriangle, faFile
} from '@fortawesome/free-solid-svg-icons'

import { faGithub, faYoutube, faLinkedin, faTwitter, faTelegram } from '@fortawesome/free-brands-svg-icons'

/* Add icons to the library */
library.add(
  faEnvelope, faHome, faHeart, faBook, faServer, faDatabase, faDiagramProject, 
  faCode, faBolt, faShield, faGithub, faYoutube, faLinkedin, faPhone, 
  faLocationDot, faPaperPlane, faCreditCard, faBars, faTimes, faExclamationCircle, 
  faCircleNotch, faCheckCircle, faInfoCircle, faGlobe, faArrowLeft, faRocket, faSearch, 
  faCalendar, faTwitter, faTelegram, faChevronDown,
  faChartLine, faEye, faUsers, faNewspaper,
  faTachometerAlt, faNewspaper, faPlusCircle, faFolder, faPlus, faEdit, 
  faTrashAlt, faEye, faMagic, faSave, faLock, faSignOutAlt, faFolderPlus, faRss,
  faBold, faItalic, faUnderline, faHeading, faParagraph, faListUl, faListOl, 
  faAlignLeft, faAlignCenter, faAlignRight, faAlignJustify, faQuoteRight, faMinus, 
  faImage, faLink, faUnlink, faUndo, faRedo,
  faVideo, faMusic, faTable,
  faCloudUploadAlt, faUpload,
  faUser, faComments, faCommentSlash, faReply, faClock,
  faDonate, faCog, faStar, faSignal,
  faDownload, faGraduationCap, faList, faBan, faCheck, faUserGraduate, 
  faMoneyBillWave, faUndo, faTrash, faArrowRight, faRedo, faFileLines, faFolderOpen,
  faArchive, faSeedling, faCircle, faExclamationTriangle, faFile
)

const app = createApp(App)

/* Add FontAwesome component */
app.component('font-awesome-icon', FontAwesomeIcon)

app.use(router)

const startupError = document.getElementById('startup-error')
const showStartupError = () => { if (startupError) startupError.hidden = false }
router.onError(showStartupError)
router.afterEach((_, __, failure) => { if (!failure && startupError) startupError.hidden = true })
router.isReady().then(async () => {
  // Let the browser paint the built homepage before Vue replaces the preview.
  const portrait = document.querySelector('#app img[src="/hero.jpg"]')
  if (portrait && !router.currentRoute.value.hash && !document.hidden) {
    await Promise.race([
      portrait.decode().catch(() => {}).then(() =>
        new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))),
      new Promise(resolve => setTimeout(resolve, 150)),
    ])
  }
  let seed = readBlogSeed(document, router.currentRoute.value.params.slug)
  app.provide(blogSeedKey, () => {
    const initial = seed
    seed = null
    return initial
  })
  app.mount('#app')
  // Initial router scrolling can precede mounting the homepage sections.
  const { name, hash } = router.currentRoute.value
  if (name === 'home' && hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  if (startupError) startupError.hidden = true
  window.clearTimeout(window.edicodesStartupTimer)
}).catch(showStartupError)
