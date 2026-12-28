import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { uk } from '@payloadcms/translations/languages/uk'
import sharp from 'sharp'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'

import { Categories } from './collections/Categories'
import { Comments } from './collections/Comments'
import { CourseCategories } from './collections/CourseCategories'
import { CourseFiles } from './collections/CourseFiles'
import { Courses } from './collections/Courses'
import { Enrollments } from './collections/Enrollments'
import { EventEnrollments } from './collections/EventEnrollments'
import { Events } from './collections/Events'
import { Likes } from './collections/Likes'
import { QuizAttempts } from './collections/QuizAttempts'
import { XpEvents } from './collections/XpEvents'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Users } from './collections/Users'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { HomeCalendar } from './HomeCalendar/config'
import { HomeSettings } from './HomeSettings/config'
import { plugins } from './plugins'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'
import { defaultOgImage } from './utilities/defaultOgImage'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// `pg-connection-string` treats sslmode `prefer`/`require`/`verify-ca` as aliases for
// `verify-full` today but warns that pg v9 changes this; make it explicit. Neon serves a
// publicly-trusted cert, so verify-full works.
const normalizeDatabaseURL = (url: string): string =>
  url.replace(/([?&]sslmode=)(prefer|require|verify-ca)\b/i, '$1verify-full')

try {
  const dbHost = new URL(process.env.DATABASE_URL || '').hostname
  console.log(`[payload] DATABASE_URL host: ${dbHost}`)
} catch {
  console.warn('[payload] DATABASE_URL is not set or not a valid URL')
}

export default buildConfig({
  serverURL: getServerSideURL(),
  admin: {
    components: {
      beforeLogin: ['@/components/BeforeLogin'],
      beforeDashboard: ['@/components/BeforeDashboard'],
      afterNavLinks: ['@/components/admin/Docs/DocsNavLinks'],
      graphics: {
        Icon: '@/components/admin/graphics/Icon',
        Logo: '@/components/admin/graphics/Logo',
      },
      views: {
        docs: {
          Component: '@/components/admin/Docs/DocsView',
          exact: false,
          path: '/docs',
        },
      },
    },
    meta: {
      description: 'Панель адміністратора навчальної платформи «Залізна Зміна»',
      icons: [
        { type: 'image/png', rel: 'icon', url: '/favicon-192.png?v=2' },
        { rel: 'apple-touch-icon', url: '/apple-touch-icon.png?v=2' },
      ],
      openGraph: {
        description: 'Панель адміністратора навчальної платформи «Залізна Зміна»',
        images: [{ height: 630, url: defaultOgImage, width: 1200 }],
        siteName: 'Залізна Зміна',
        title: 'Панель адміністратора — Залізна Зміна',
      },
      titleSuffix: '— Залізна Зміна',
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  editor: defaultLexical,
  db: postgresAdapter({
    pool: {
      connectionString: normalizeDatabaseURL(process.env.DATABASE_URL || ''),
    },
    push: !process.env.CI,
  }),
  collections: [
    Pages,
    Posts,
    Media,
    Categories,
    Users,
    CourseCategories,
    CourseFiles,
    Courses,
    Enrollments,
    Events,
    EventEnrollments,
    Comments,
    Likes,
    QuizAttempts,
    XpEvents,
  ],
  cors: [
    getServerSideURL(),
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
    process.env.VERCEL_ENV === 'preview' && process.env.VERCEL_BRANCH_URL
      ? `https://${process.env.VERCEL_BRANCH_URL}`
      : '',
  ].filter(Boolean),
  globals: [Header, Footer, HomeSettings, HomeCalendar],
  i18n: {
    fallbackLanguage: 'uk',
    // uk only: with `en` listed, Payload ≥3.79 matches regional Accept-Language
    // tags (en-US → en) and English-locale browsers get an English admin UI.
    supportedLanguages: { uk },
    translations: {
      uk: {
        general: {
          creatingNewLabel: 'Створення: {{label}}',
          payloadSettings: 'Налаштування панелі',
        },
        // The redirects plugin ships no uk translations, and with fallbackLanguage=uk
        // the raw `plugin-redirects:*` keys leak into the admin UI without these.
        'plugin-redirects': {
          customUrl: 'Власна URL-адреса',
          documentToRedirect: 'Документ, на який перенаправляти',
          fromUrl: 'Стара URL-адреса',
          internalLink: 'Внутрішнє посилання',
          redirectType: 'Тип перенаправлення',
          toUrlType: 'Тип цільової адреси',
        },
      },
    },
  },
  localization: {
    locales: [
      { label: { uk: 'Українська', en: 'Ukrainian' }, code: 'uk' },
      { label: { uk: 'Англійська', en: 'English' }, code: 'en' },
    ],
    defaultLocale: 'uk',
    fallback: true,
  },
  plugins,
  email: process.env.RESEND_API_KEY
    ? resendAdapter({
        defaultFromAddress: process.env.EMAIL_FROM || 'onboarding@resend.dev',
        defaultFromName: 'Learning Platform',
        apiKey: process.env.RESEND_API_KEY,
      })
    : undefined,
  secret: process.env.PAYLOAD_SECRET,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        if (req.user) return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    tasks: [],
  },
})
