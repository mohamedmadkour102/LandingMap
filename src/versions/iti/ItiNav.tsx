import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'
import ItiLogo from './ItiLogo'
import { COPY, LANGS, LANG_NAMES, type Lang } from './content'

/** About Us stands for three sections of the page: About, Vision & Mission and the Core Values */
const LINKS = [
  { href: '#about', key: 'about', covers: ['about', 'vision', 'values'] },
  { href: '#businesses', key: 'businesses', covers: ['businesses'] },
  { href: '#footprint', key: 'footprint', covers: ['footprint'] },
  { href: '#contact', key: 'contact', covers: ['contact'] },
] as const

const SECTION_IDS = LINKS.flatMap((l) => l.covers as readonly string[])
const LANG_FONT: Record<Lang, string> = { en: 'Figtree, sans-serif', es: 'Figtree, sans-serif', ar: 'IBM Plex Sans Arabic, sans-serif' }

/** The page's languages, behind one pill: the current one on the pill, all three in the menu */
function LanguageMenu({ lang }: { lang: Lang }) {
  const t = COPY.nav
  const { search, hash } = useLocation()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`${t.language[lang]}: ${LANG_NAMES[lang]} ${lang.toUpperCase()}`}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-2 rounded-full border px-3 py-2 text-[0.8rem] font-semibold text-white transition sm:px-4 ${open ? 'border-white' : 'border-white/35 hover:border-white'}`}
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 opacity-80" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17" />
        </svg>
        {/* the full name where there is room, the code on a phone */}
        <span className="hidden sm:inline" style={{ fontFamily: LANG_FONT[lang] }}>
          {LANG_NAMES[lang]}
        </span>
        <span className="uppercase sm:hidden" dir="ltr">
          {lang}
        </span>
        <svg viewBox="0 0 12 12" className={`h-2.5 w-2.5 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="iti-lang-menu absolute end-0 top-full z-10 mt-2 min-w-[10.5rem] rounded-2xl p-1.5"
          >
            {LANGS.map((l) => (
              <li key={l}>
                <Link
                  to={{ pathname: `/${l}`, search, hash }}
                  lang={l}
                  dir={l === 'ar' ? 'rtl' : 'ltr'}
                  aria-current={l === lang ? 'true' : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between gap-4 rounded-xl px-3.5 py-2.5 text-[0.86rem] font-semibold transition ${
                    l === lang ? 'bg-white/10 text-white' : 'text-white/75 hover:bg-white/[0.07] hover:text-white'
                  }`}
                  style={{ fontFamily: LANG_FONT[l] }}
                >
                  {LANG_NAMES[l]}
                  {l === lang && (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-[var(--iti-copper-soft)]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m3.5 8.5 3 3 6-7" />
                    </svg>
                  )}
                </Link>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** One bar for the whole page: transparent over the hero's top, then navy glass everywhere — it never changes identity mid-scroll */
export default function ItiNav({ lang, built = 0 }: { lang: Lang; /** how many parts of the page under the hero exist so far (ItiPage builds them one after another) */ built?: number }) {
  const t = COPY.nav
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)
  const calm = useReducedMotion()

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  /* scrollspy: which section is under the bar */
  const [section, setSection] = useState<string | null>(null)
  useEffect(() => {
    const ids = ['top', ...SECTION_IDS]
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setSection(e.target.id)
      },
      { rootMargin: '-38px 0px -92% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
    // the sections are looked up by id, so the watch is set again as each one comes into being
  }, [built])
  const active = LINKS.find((l) => (l.covers as readonly string[]).includes(section ?? ''))?.key ?? null

  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 })

  return (
    <header className={`fixed inset-x-0 top-0 z-50 ${open ? 'iti-nav-open' : solid ? 'iti-nav-glass-night' : ''}`}>
      {/* The bar's navy glass is a layer of its own, and only its opacity moves as the bar turns solid. Fading the
          blur itself in (it used to be animated on the header) made the browser blur the page behind the whole bar
          at a new strength on every frame, and the bar stuttered on the first scroll.
          The layer exists only while the bar is solid: a blurring layer under the clear bar, even an invisible one,
          costs the bar's text its sharper rendering on Windows. */}
      <AnimatePresence initial={false}>
        {(solid || open) && (
          <motion.span
            key="glass"
            className="iti-nav-glass"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: calm ? 0 : 0.5, ease: [0.4, 0, 0.2, 1] }}
          />
        )}
      </AnimatePresence>
      {solid && (
        <motion.div className="iti-progress absolute inset-x-0 bottom-0 h-[2px] origin-left rtl:origin-right" style={{ scaleX: progress }} aria-hidden />
      )}
      <nav className={`mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 transition-[height] min-[360px]:px-5 sm:gap-6 duration-500 sm:px-8 ${solid ? 'h-[68px]' : 'h-[76px]'}`}>
        <a href="#top" aria-label="ITI Group" className="shrink-0">
          {/* Full horizontal logo at its 220px digital minimum (guideline p.14);
              below that, the simplified logo without the descriptor (p.16). */}
          <ItiLogo tone="white" layout="horizontal" className="hidden h-[56px] w-[224px] sm:block" />
          <ItiLogo tone="white" layout="horizontal" descriptor={false} className="h-8 w-[132px] min-[360px]:h-9 min-[360px]:w-[150px] sm:hidden" />
        </a>

        <ul className="hidden items-center gap-9 lg:flex">
          {LINKS.map((l) => (
            <li key={l.key}>
              <a
                href={l.href}
                aria-current={active === l.key ? 'true' : undefined}
                className={`relative py-2 text-[0.84rem] font-medium transition ${
                  active === l.key && solid ? 'text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                {t[l.key][lang]}
                {solid && active === l.key && (
                  <motion.span
                    layoutId="iti-nav-active"
                    className="absolute inset-x-0 -bottom-0.5 mx-auto h-[2px] w-full rounded-full bg-[var(--iti-copper-soft)]"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-1.5 min-[360px]:gap-3">
          <LanguageMenu lang={lang} />
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full text-white lg:hidden"
            aria-expanded={open}
            aria-label={open ? t.close[lang] : t.menu[lang]}
            onClick={() => setOpen((o) => !o)}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
              {open ? (
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path d="M4 8h16M4 16h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.ul
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-white/10 px-5 lg:hidden"
          >
            {LINKS.map((l) => (
              <li key={l.key}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block border-b border-white/10 py-4 text-base font-semibold text-white last:border-0"
                >
                  {t[l.key][lang]}
                </a>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </header>
  )
}
