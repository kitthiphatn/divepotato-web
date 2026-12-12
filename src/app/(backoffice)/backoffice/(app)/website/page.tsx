import type { Metadata } from 'next'

import type { SlideInput } from '@/backoffice/actions/website'
import { mediaLibrary, mediaUrl, relId } from '@/backoffice/data'
import { ymd } from '@/backoffice/format'
import { BO, WEB_TABS, type WebTab } from '@/backoffice/nav'
import { requireUser, type Session } from '@/backoffice/server'
import { lexicalToBlocks, newBlock } from '@/backoffice/blocks'
import { AboutEditor } from '@/backoffice/ui/AboutEditor'
import { FaqManager, type FaqRow } from '@/backoffice/ui/Faqs'
import { CookieForm } from '@/backoffice/ui/CookieForm'
import { MediaLibrary, type LibraryItem } from '@/backoffice/ui/MediaLibrary'
import { PoliciesForm } from '@/backoffice/ui/Policies'
import { PopupEditor } from '@/backoffice/ui/PopupEditor'
import { ReviewsManager, type ReviewRow } from '@/backoffice/ui/Reviews'
import { DEFAULT_POLICY } from '@/site/policies'
import { HomeSectionsForm } from '@/backoffice/ui/HomeSections'
import { SiteInfoForm } from '@/backoffice/ui/SiteInfo'
import { WebsiteFrame } from '@/backoffice/ui/fields'
import { PagesList, type BuiltinRow, type PageRow } from '@/backoffice/ui/PagesList'
import { MenuEditor, type MenuItem } from '@/backoffice/ui/MenuEditor'
import { ContactFabForm } from '@/backoffice/ui/ContactFabForm'
import { FAQ_CATS, SERVICE_ICON_KEYS } from '@/backoffice/website'
import { WebsiteEditor, type ArticleRow } from '@/backoffice/ui/Website'
import { DEFAULT_FONT, isSiteFont } from '@/site/fonts'
import { readFab } from '@/site/contactFab'
import { getDict } from '@/site/i18n'
import { MENU_PAGES, orderMenu, pageKey, readMenu } from '@/site/menu'

export const metadata: Metadata = { title: 'หน้าเว็บไซต์ · Website' }

const loc = (locale: 'th' | 'en') => ({ locale, fallbackLocale: false as const, depth: 0 })

// /backoffice/website?tab=... : one screen per tab; each loads only what it shows
export default async function WebsitePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const s = await requireUser('website')
  const sp = await searchParams
  const tab: WebTab = WEB_TABS.find((t) => t === sp.tab) ?? 'slides'
  return (
    <WebsiteFrame lang={s.lang} tab={tab}>
      <TabScreen s={s} tab={tab} />
    </WebsiteFrame>
  )
}

function TabScreen({ s, tab }: { s: Session; tab: WebTab }) {
  switch (tab) {
    case 'pages':
      return <PagesTab s={s} />
    case 'menu':
      return <MenuTab s={s} />
    case 'fab':
      return <FabTab s={s} />
    case 'site':
      return <SiteTab s={s} />
    case 'home':
      return <HomeTab s={s} />
    case 'about':
      return <AboutTab s={s} />
    case 'faq':
      return <FaqTab s={s} />
    case 'reviews':
      return <ReviewsTab s={s} />
    case 'policies':
      return <PoliciesTab s={s} />
    case 'popup':
      return <PopupTab s={s} />
    case 'cookie':
      return <CookieTab s={s} />
    case 'media':
      return <MediaTab s={s} />
    default:
      return <SlidesTab s={s} tab={tab === 'articles' || tab === 'ann' ? tab : 'slides'} />
  }
}

async function SlidesTab({ s, tab }: { s: Session; tab: 'slides' | 'articles' | 'ann' }) {
  const [homeTh, homeEn, annTh, annEn, posts, library] = await Promise.all([
    s.payload.findGlobal({ slug: 'home-sections', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'home-sections', ...loc('en'), ...s.as }),
    s.payload.findGlobal({ slug: 'announcement', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'announcement', ...loc('en'), ...s.as }),
    s.payload.find({
      collection: 'posts',
      draft: true,
      sort: '-publishedAt',
      limit: 50,
      depth: 1,
      locale: s.lang,
      ...s.as,
    }),
    mediaLibrary(s),
  ])

  const enRows = new Map((homeEn.heroSlides ?? []).map((r) => [r.id, r]))
  const slides: SlideInput[] = (homeTh.heroSlides ?? []).map((r) => {
    const en = r.id ? enRows.get(r.id) : undefined
    return {
      id: r.id ?? null,
      image: relId(r.image),
      title: { th: r.title ?? '', en: en?.title ?? '' },
      subtitle: { th: r.subtitle ?? '', en: en?.subtitle ?? '' },
      buttonLabel: { th: r.buttonLabel ?? '', en: en?.buttonLabel ?? '' },
      buttonLink: r.buttonLink ?? '',
    }
  })

  const articles: ArticleRow[] = posts.docs.map((p) => ({
    id: p.id,
    title: p.title ?? '',
    category: p.category ?? 'news',
    date: p.publishedAt ? ymd(p.publishedAt) : '',
    published: p._status === 'published',
    cover: mediaUrl(p.cover),
  }))

  return (
    <WebsiteEditor
      lang={s.lang}
      tab={tab}
      slides={slides}
      announcement={{
        enabled: Boolean(annTh.enabled),
        tone: annTh.tone === 'warning' ? 'warning' : 'info',
        message: { th: annTh.message ?? '', en: annEn.message ?? '' },
        link: annTh.link ?? '',
      }}
      articles={articles}
      library={library}
    />
  )
}

// Where each page the site always has is edited (they show data from the booking system, so they
// have their own screens rather than blocks)
const BUILTIN_EDIT: Record<(typeof MENU_PAGES)[number], { href: string; th: string; en: string }> =
  {
    home: {
      href: `${BO}/website?tab=slides`,
      th: 'สไลด์หน้าแรก',
      en: 'Home slides',
    },
    courses: { href: `${BO}/trips`, th: 'ทริปและคอร์ส', en: 'Trips & courses' },
    trips: { href: `${BO}/trips`, th: 'ทริปและคอร์ส', en: 'Trips & courses' },
    boats: { href: `${BO}/trips/boats`, th: 'เรือและรีสอร์ต', en: 'Boats & resorts' },
    equipment: { href: `${BO}/shop`, th: 'ร้านค้า', en: 'Shop' },
    about: { href: `${BO}/website?tab=about`, th: 'เกี่ยวกับเรา', en: 'About page' },
    articles: { href: `${BO}/website?tab=articles`, th: 'บทความ News', en: 'News articles' },
    contact: {
      href: `${BO}/website?tab=site`,
      th: 'ข้อมูลร้าน',
      en: 'Shop info',
    },
  }

async function PagesTab({ s }: { s: Session }) {
  const site = await s.payload.findGlobal({ slug: 'site-settings', ...loc('th'), ...s.as })
  const saved = new Map(readMenu(site.menu).map((e) => [e.key, e]))
  const names = getDict(s.lang).nav
  const PATHS: Record<(typeof MENU_PAGES)[number], string> = {
    home: '/',
    courses: '/courses',
    trips: '/trips',
    boats: '/boats',
    equipment: '/equipment',
    about: '/about',
    articles: '/articles',
    contact: '/contact',
  }
  const builtins: BuiltinRow[] = [
    ...MENU_PAGES.map((k) => {
      const e = saved.get(k)
      return {
        key: k as string,
        title: e?.[s.lang] || names[k],
        path: PATHS[k],
        inMenu: !e?.hidden,
        edit: BUILTIN_EDIT[k].href,
        editLabel: s.lang === 'en' ? BUILTIN_EDIT[k].en : BUILTIN_EDIT[k].th,
      }
    }),
    {
      key: 'policy',
      title: s.lang === 'en' ? 'Policies' : 'นโยบาย',
      path: '/policy/…',
      inMenu: false,
      edit: `${BO}/website?tab=policies`,
      editLabel: s.lang === 'en' ? 'Policies' : 'หน้านโยบาย',
    },
  ]
  const res = await s.payload.find({
    collection: 'pages',
    draft: true,
    sort: 'title',
    pagination: false,
    depth: 0,
    locale: s.lang,
    ...s.as,
  })
  const pages: PageRow[] = res.docs.map((p) => ({
    id: p.id,
    title: p.title ?? '',
    slug: p.slug ?? '',
    published: p._status === 'published',
    noindex: Boolean(p.noindex),
    showInNav: Boolean(p.showInNav),
    blocks: p.layout?.length ?? 0,
    updated: p.updatedAt ? ymd(p.updatedAt) : '',
  }))
  return <PagesList lang={s.lang} pages={pages} builtins={builtins} />
}

// Top menu: the site's pages plus published custom pages ticked "show in menu", in the saved order
async function MenuTab({ s }: { s: Session }) {
  const pageOpts = {
    collection: 'pages' as const,
    where: { showInNav: { equals: true }, _status: { equals: 'published' } },
    sort: ['navOrder', 'title'],
    pagination: false as const,
    depth: 0,
    ...s.as,
  }
  const [settings, pagesTh, pagesEn] = await Promise.all([
    s.payload.findGlobal({ slug: 'site-settings', ...loc('th'), ...s.as }),
    s.payload.find({ ...pageOpts, ...loc('th') }),
    s.payload.find({ ...pageOpts, ...loc('en') }),
  ])
  const th = getDict('th').nav
  const en = getDict('en').nav
  const enById = new Map(pagesEn.docs.map((p) => [p.id, p]))
  const site: MenuItem[] = MENU_PAGES.map((k) => ({
    key: k,
    kind: 'site',
    name: { th: th[k], en: en[k] },
    path: k === 'home' ? '/' : `/${k}`,
  }))
  const pages: MenuItem[] = pagesTh.docs.flatMap((p) => {
    if (!p.slug) return []
    const e = enById.get(p.id)
    return [
      {
        key: pageKey(p.id),
        kind: 'page',
        name: {
          th: p.navLabel || p.title || p.slug,
          en: e?.navLabel || e?.title || p.navLabel || p.title || p.slug,
        },
        path: `/${p.slug}`,
      },
    ]
  })
  const saved = readMenu(settings.menu)
  const items = orderMenu([...site.slice(0, -1), ...pages, site[site.length - 1]], saved)
  const byKey = new Map(saved.map((r) => [r.key, r]))
  return (
    <MenuEditor
      lang={s.lang}
      items={items}
      rows={items.map((it) => byKey.get(it.key) ?? { key: it.key, hidden: false, th: '', en: '' })}
    />
  )
}

async function FabTab({ s }: { s: Session }) {
  const [th, library] = await Promise.all([
    s.payload.findGlobal({ slug: 'site-settings', ...loc('th'), ...s.as }),
    mediaLibrary(s),
  ])
  const c = th.contact ?? {}
  return (
    <ContactFabForm
      lang={s.lang}
      library={library}
      enabled={th.lineFloat !== false}
      value={readFab(th.contactFab)}
      shop={{
        lineUrl: c.lineUrl ?? '',
        phone: c.phone ?? '',
        whatsappUrl: c.whatsappUrl ?? '',
        facebookUrl: c.facebookUrl ?? '',
        instagramUrl: c.instagramUrl ?? '',
        email: c.email ?? '',
      }}
    />
  )
}

async function SiteTab({ s }: { s: Session }) {
  const [th, en, library] = await Promise.all([
    s.payload.findGlobal({ slug: 'site-settings', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'site-settings', ...loc('en'), ...s.as }),
    mediaLibrary(s),
  ])
  const c = th.contact ?? {}
  const p = (a?: string | null, b?: string | null) => ({ th: a ?? '', en: b ?? '' })
  return (
    <SiteInfoForm
      lang={s.lang}
      library={library}
      value={{
        siteName: p(th.siteName, en.siteName),
        logo: relId(th.logo),
        favicon: relId(th.favicon),
        contact: {
          phone: c.phone ?? '',
          lineId: c.lineId ?? '',
          lineUrl: c.lineUrl ?? '',
          email: c.email ?? '',
          whatsappUrl: c.whatsappUrl ?? '',
          facebookUrl: c.facebookUrl ?? '',
          instagramUrl: c.instagramUrl ?? '',
          tiktokUrl: c.tiktokUrl ?? '',
          youtubeUrl: c.youtubeUrl ?? '',
          hours: p(c.hours, en.contact?.hours),
          address: p(c.address, en.contact?.address),
          mapLocation: c.mapLocation ?? '',
        },
        hero: {
          title: p(th.hero?.title, en.hero?.title),
          subtitle: p(th.hero?.subtitle, en.hero?.subtitle),
          background: relId(th.hero?.background),
        },
        footerNote: p(th.footerNote, en.footerNote),
        analyticsId: th.analyticsId ?? '',
        metaPixelId: th.metaPixelId ?? '',
        googleReviewsUrl: th.googleReviewsUrl ?? '',
        font: isSiteFont(th.font) ? th.font : DEFAULT_FONT,
      }}
    />
  )
}

async function HomeTab({ s }: { s: Session }) {
  const [th, en] = await Promise.all([
    s.payload.findGlobal({ slug: 'home-sections', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'home-sections', ...loc('en'), ...s.as }),
  ])
  const enRows = new Map((en.services ?? []).map((r) => [r.id, r]))
  return (
    <HomeSectionsForm
      lang={s.lang}
      value={{
        services: (th.services ?? []).map((r) => {
          const e = r.id ? enRows.get(r.id) : undefined
          return {
            id: r.id ?? null,
            icon: SERVICE_ICON_KEYS.find((k) => k === r.icon) ?? 'mask',
            title: { th: r.title ?? '', en: e?.title ?? '' },
            text: { th: r.text ?? '', en: e?.text ?? '' },
          }
        }),
        showTrips: th.showTrips !== false,
        showCourses: th.showCourses !== false,
        showNews: th.showNews !== false,
        showFaq: th.showFaq !== false,
      }}
    />
  )
}

async function AboutTab({ s }: { s: Session }) {
  const [th, en, library] = await Promise.all([
    s.payload.findGlobal({ slug: 'about-page', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'about-page', ...loc('en'), ...s.as }),
    mediaLibrary(s),
  ])
  const bth = lexicalToBlocks(th.content)
  const ben = lexicalToBlocks(en.content)
  const enRows = new Map((en.stats ?? []).map((r) => [r.id, r]))
  return (
    <AboutEditor
      lang={s.lang}
      library={library}
      lossy={{ th: bth.lossy, en: ben.lossy }}
      value={{
        title: { th: th.title ?? '', en: en.title ?? '' },
        intro: { th: th.intro ?? '', en: en.intro ?? '' },
        image: relId(th.image),
        stats: (th.stats ?? []).map((r) => ({
          id: r.id ?? null,
          value: r.value ?? '',
          label: { th: r.label ?? '', en: (r.id ? enRows.get(r.id)?.label : '') ?? '' },
        })),
        content: {
          th: bth.blocks.length ? bth.blocks : [newBlock('p')],
          en: ben.blocks.length ? ben.blocks : [newBlock('p')],
        },
        contentDirty: { th: false, en: false },
        seoTitle: { th: th.seo?.title ?? '', en: en.seo?.title ?? '' },
        seoDescription: { th: th.seo?.description ?? '', en: en.seo?.description ?? '' },
        seoImage: relId(th.seo?.image),
      }}
    />
  )
}

async function FaqTab({ s }: { s: Session }) {
  const opts = { pagination: false as const, sort: 'order', depth: 0, ...s.as }
  const [th, en] = await Promise.all([
    s.payload.find({ collection: 'faqs', ...opts, ...loc('th') }),
    s.payload.find({ collection: 'faqs', ...opts, ...loc('en') }),
  ])
  const enById = new Map(en.docs.map((d) => [d.id, d]))
  const faqs: FaqRow[] = th.docs.map((d) => {
    const e = enById.get(d.id)
    return {
      id: d.id,
      question: { th: d.question ?? '', en: e?.question ?? '' },
      answer: { th: d.answer ?? '', en: e?.answer ?? '' },
      category: FAQ_CATS.find((c) => c === d.category) ?? 'general',
      showOnHome: Boolean(d.showOnHome),
      order: d.order ?? 10,
    }
  })
  // Remount with fresh rows after a save (the list keeps its own copy for reordering)
  const version = th.docs.map((d) => `${d.id}:${d.updatedAt}`).join('|')
  return <FaqManager key={version} lang={s.lang} faqs={faqs} />
}

async function ReviewsTab({ s }: { s: Session }) {
  const opts = { pagination: false as const, sort: 'order', depth: 0, ...s.as }
  const [th, en] = await Promise.all([
    s.payload.find({ collection: 'reviews', ...opts, ...loc('th') }),
    s.payload.find({ collection: 'reviews', ...opts, ...loc('en') }),
  ])
  const enById = new Map(en.docs.map((d) => [d.id, d]))
  const reviews: ReviewRow[] = th.docs.map((d) => {
    const e = enById.get(d.id)
    return {
      id: d.id,
      name: d.name,
      text: { th: d.text ?? '', en: e?.text ?? '' },
      about: { th: d.about ?? '', en: e?.about ?? '' },
      rating: d.rating ?? 5,
      source: d.source ?? 'other',
      published: d.published !== false,
      order: d.order ?? 0,
    }
  })
  return <ReviewsManager lang={s.lang} reviews={reviews} />
}

async function PoliciesTab({ s }: { s: Session }) {
  const [th, en] = await Promise.all([
    s.payload.findGlobal({ slug: 'policies', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'policies', ...loc('en'), ...s.as }),
  ])
  return (
    <PoliciesForm
      lang={s.lang}
      value={{
        privacy: {
          th: th.privacy || DEFAULT_POLICY.th.privacy,
          en: en.privacy || DEFAULT_POLICY.en.privacy,
        },
        terms: { th: th.terms || DEFAULT_POLICY.th.terms, en: en.terms || DEFAULT_POLICY.en.terms },
      }}
    />
  )
}

// An instant as a datetime-local value in shop time (UTC+7, no daylight saving)
const toShopInput = (iso?: string | null) =>
  iso ? new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(0, 16) : ''

async function PopupTab({ s }: { s: Session }) {
  const [th, en, library] = await Promise.all([
    s.payload.findGlobal({ slug: 'popup', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'popup', ...loc('en'), ...s.as }),
    mediaLibrary(s),
  ])
  const enRows = new Map((en.slides ?? []).map((r) => [r.id, r]))
  return (
    <PopupEditor
      lang={s.lang}
      library={library}
      value={{
        enabled: Boolean(th.enabled),
        frequency: th.frequency === 'session' ? 'session' : 'day',
        startsAt: toShopInput(th.startsAt),
        endsAt: toShopInput(th.endsAt),
        framed: th.framed !== false,
        autoplay: Boolean(th.autoplay),
        autoplaySeconds: th.autoplaySeconds ?? 5,
        slides: (th.slides ?? []).map((r) => {
          const e = r.id ? enRows.get(r.id) : undefined
          return {
            id: r.id ?? null,
            image: { th: relId(r.image), en: relId(e?.image) },
            mobileImage: { th: relId(r.mobileImage), en: relId(e?.mobileImage) },
            link: r.link ?? '',
          }
        }),
      }}
    />
  )
}

async function CookieTab({ s }: { s: Session }) {
  const [th, en] = await Promise.all([
    s.payload.findGlobal({ slug: 'cookie-consent', ...loc('th'), ...s.as }),
    s.payload.findGlobal({ slug: 'cookie-consent', ...loc('en'), ...s.as }),
  ])
  return (
    <CookieForm
      lang={s.lang}
      value={{
        message: { th: th.message ?? '', en: en.message ?? '' },
        policyUrl: th.policyUrl ?? '',
      }}
    />
  )
}

async function MediaTab({ s }: { s: Session }) {
  const opts = { sort: '-createdAt', limit: 1000, depth: 0, ...s.as }
  const [th, en] = await Promise.all([
    s.payload.find({ collection: 'media', ...opts, ...loc('th') }),
    s.payload.find({ collection: 'media', ...opts, ...loc('en') }),
  ])
  const enAlt = new Map(en.docs.map((d) => [d.id, d.alt ?? '']))
  const items: LibraryItem[] = th.docs
    .filter((m) => m.url)
    .map((m) => ({
      id: m.id,
      url: mediaUrl(m)!,
      filename: m.filename ?? '',
      altTh: m.alt ?? '',
      altEn: enAlt.get(m.id) ?? '',
      mimeType: m.mimeType ?? '',
      filesize: m.filesize ?? 0,
      width: m.width ?? null,
      height: m.height ?? null,
      createdAt: m.createdAt,
    }))
  return <MediaLibrary lang={s.lang} items={items} canDelete={s.can('delete')} />
}
