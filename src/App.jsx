import './App.css'
import HeroCanvas from './components/HeroCanvas.jsx'
import PageCanvas from './components/PageCanvas.jsx'
import { profile } from './profile.js'
import { useEffect, useMemo, useRef, useState } from 'react'

function App() {
  const deckRef = useRef(null)
  const headingRef = useRef(null)
  const pageTimerRef = useRef(0)
  const stepIndexRef = useRef(0)
  const swipeRef = useRef({ x: 0, y: 0, t: 0, active: false })

  const [stepIndex, setStepIndex] = useState(0)
  const [direction, setDirection] = useState('forward')
  const [pageStack, setPageStack] = useState([
    { idx: 0, phase: 'idle', dir: 'forward', k: 'p-0' },
  ])
  const [copiedEmail, setCopiedEmail] = useState(false)

  const [theme, setTheme] = useState(() => {
    try {
      const saved = window.localStorage?.getItem?.('theme')
      return saved === 'light' || saved === 'dark' ? saved : 'dark'
    } catch {
      return 'dark'
    }
  })

  useEffect(() => {
    try {
      document.documentElement.dataset.theme = theme
      window.localStorage?.setItem?.('theme', theme)
    } catch {
      // ignore
    }
  }, [theme])
  const normalizeUrl = (value) => {
    const raw = String(value || '').trim()
    if (!raw) return ''
    if (raw.startsWith('http://') || raw.startsWith('https://')) return raw
    return `https://${raw}`
  }

  const resumeUrl = normalizeUrl(profile.links?.resume)

  const steps = useMemo(
    () => [
      {
        key: 'home',
        label: 'Home',
        render: () => (
          <div className="hero">
            <HeroCanvas />
            <div className="heroInner">
              <p className="kicker">{profile.location}</p>
              <h1 ref={headingRef} tabIndex={-1} className="title">
                {profile.name}
              </h1>
              <p className="summary">{profile.summary}</p>
              <div className="ctaRow">
                <a className="btn" href={`mailto:${profile.email}`}>
                  Email
                </a>
                <button
                  className="btn ghost"
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard?.writeText?.(profile.email)
                      setCopiedEmail(true)
                      window.setTimeout(() => setCopiedEmail(false), 1200)
                    } catch {
                      // ignore
                    }
                  }}
                >
                  {copiedEmail ? 'Copied!' : 'Copy Email'}
                </button>

                {resumeUrl ? (
                  <a
                    className="btn ghost"
                    href={resumeUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Resume
                  </a>
                ) : (
                  <button
                    className="btn ghost"
                    type="button"
                    disabled
                    title="Add a resume URL in src/profile.js → links.resume"
                  >
                    Resume
                  </button>
                )}
                <a
                  className="btn ghost"
                  href={profile.links.github}
                  target="_blank"
                  rel="noreferrer"
                >
                  GitHub
                </a>
                <a
                  className="btn ghost"
                  href={profile.links.linkedin}
                  target="_blank"
                  rel="noreferrer"
                >
                  LinkedIn
                </a>
              </div>
              <p className="meta">{profile.email}</p>
              <div className="startRow">
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    const now = Date.now()
                    setDirection('forward')
                    setStepIndex(1)
                    setPageStack([
                      { idx: 0, phase: 'leave', dir: 'forward', k: `leave-0-${now}` },
                      { idx: 1, phase: 'enter', dir: 'forward', k: `enter-1-${now}` },
                    ])
                    window.clearTimeout(pageTimerRef.current)
                    pageTimerRef.current = window.setTimeout(() => {
                      setPageStack([
                        { idx: 1, phase: 'idle', dir: 'forward', k: `idle-1-${Date.now()}` },
                      ])
                    }, 560)
                  }}
                >
                  Start
                </button>
                <span className="muted">Use → / ← keys too</span>
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'summary',
        label: 'Summary',
        render: () => {
          const cgpaLine =
            profile.education?.[0]?.highlights?.find((h) =>
              String(h).toLowerCase().includes('cgpa'),
            ) || ''
          const cgpaValue = cgpaLine.includes(':') ? cgpaLine.split(':')[1].trim() : cgpaLine

          const primarySkills = [
            ...new Set([
              ...(profile.skills?.Programming || []).slice(0, 2),
              'Data Structures',
              ...(profile.skills?.['Web Technologies'] || []).slice(-1),
              'Figma',
            ]),
          ]

          const highlights = [
            '170+ DSA problems solved',
            'Strong DSA + OOP foundation',
            'Frontend development with React',
            'UI/UX systems in Figma',
          ]

          return (
            <div className="pageScene">
              <PageCanvas variant="summary" />
              <div className="pageBody">
                <div className="litPanel">
                  <div className="pageHeader">
                    <p className="pageKicker">B.Tech CSE • Chitkara University</p>
                    <h1 ref={headingRef} tabIndex={-1} className="pageTitle">
                      Professional Summary
                    </h1>
                    <p className="pageSub">React • Data Structures & Algorithms • UI/UX</p>
                  </div>

                  <div className="pageGrid">
                    <div className="stack">
                      <div className="card cardHero" style={{ '--stagger': 0 }}>
                        <p>{profile.summary}</p>
                      </div>

                      <div className="card" style={{ '--stagger': 1 }}>
                        <h3 className="cardTitle">Highlights</h3>
                        <ul className="bullets">
                          {highlights.map((h) => (
                            <li key={h}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="stack">
                      <div className="card" style={{ '--stagger': 2 }}>
                        <h3 className="cardTitle">Quick Facts</h3>
                        <div className="factsGrid">
                          <div className="fact">
                            <span className="factLabel">Location</span>
                            <span className="factValue">{profile.location}</span>
                          </div>
                          <div className="fact">
                            <span className="factLabel">CGPA</span>
                            <span className="factValue">{cgpaValue || '8.69 / 10'}</span>
                          </div>
                          <div className="fact">
                            <span className="factLabel">DSA Problems</span>
                            <span className="factValue">170+</span>
                          </div>
                          <div className="fact">
                            <span className="factLabel">Projects</span>
                            <span className="factValue">{profile.projects.length}</span>
                          </div>
                        </div>
                      </div>

                      <div className="card" style={{ '--stagger': 3 }}>
                        <h3 className="cardTitle">Primary Skills</h3>
                        <div className="tagList">
                          {primarySkills.map((s) => (
                            <span key={s} className="tag">
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        },
      },
      {
        key: 'skills',
        label: 'Skills',
        render: () => (
          <div className="pageScene">
            <PageCanvas variant="skills" />
            <div className="pageBody">
              <div className="litPanel">
                <div className="pageHeader">
                  <p className="pageKicker">Technical Skills</p>
                  <h1 ref={headingRef} tabIndex={-1} className="pageTitle">
                    Skills & Tools
                  </h1>
                  <p className="pageSub">Programming • Web • Core Concepts • Design</p>
                </div>
                <div className="cardGrid">
                  {Object.entries(profile.skills).map(([group, items], idx) => (
                    <div key={group} className="card" style={{ '--stagger': idx }}>
                      <h3 className="cardTitle">{group}</h3>
                      <div className="tagList">
                        {items.map((item) => (
                          <span key={item} className="tag">
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'projects',
        label: 'Projects',
        render: () => (
          <div className="pageScene">
            <PageCanvas variant="projects" />
            <div className="pageBody">
              <div className="litPanel">
                <div className="pageHeader">
                  <p className="pageKicker">Projects</p>
                  <h1 ref={headingRef} tabIndex={-1} className="pageTitle">
                    Selected Work
                  </h1>
                  <p className="pageSub">UI/UX • Frontend • Performance • Interaction</p>
                </div>
                <div className="cardGrid">
                  {profile.projects.map((p, idx) => (
                    <article key={p.title} className="card" style={{ '--stagger': idx }}>
                      <h3 className="cardTitle">{p.title}</h3>
                      <ul className="bullets">
                        {p.bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>

                      <div className="projectActions" aria-label="Project links">
                        {p.links?.live ? (
                          <a
                            className="btn small"
                            href={normalizeUrl(p.links.live)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Live (Vercel)
                          </a>
                        ) : (
                          <button
                            className="btn small"
                            type="button"
                            disabled
                            title="Add a live URL in src/profile.js → projects[].links.live"
                          >
                            Live (Vercel)
                          </button>
                        )}

                        {p.links?.repo ? (
                          <a
                            className="btn small ghost"
                            href={normalizeUrl(p.links.repo)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Repo
                          </a>
                        ) : (
                          <button
                            className="btn small ghost"
                            type="button"
                            disabled
                            title="Add a repo URL in src/profile.js → projects[].links.repo"
                          >
                            Repo
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'education',
        label: 'Education',
        render: () => (
          <div className="pageScene">
            <PageCanvas variant="education" />
            <div className="pageBody">
              <div className="litPanel">
                <div className="pageHeader">
                  <p className="pageKicker">Education</p>
                  <h1 ref={headingRef} tabIndex={-1} className="pageTitle">
                    Academic Journey
                  </h1>
                  <p className="pageSub">Coursework • CGPA • Learning Track</p>
                </div>

                <div className="cardGrid">
                  {profile.education.map((e, idx) => (
                    <article
                      key={`${e.institute}-${e.program}`}
                      className="card"
                      style={{ '--stagger': idx }}
                    >
                      <div className="row">
                        <h3 className="cardTitle">{e.institute}</h3>
                        {e.period ? <span className="pill">{e.period}</span> : null}
                      </div>
                      <p className="muted">{e.program}</p>
                      {e.highlights.length ? (
                        <ul className="bullets">
                          {e.highlights.map((h) => (
                            <li key={h}>{h}</li>
                          ))}
                        </ul>
                      ) : null}
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ),
      },
      {
        key: 'contact',
        label: 'Contact',
        render: () => (
          <div className="pageScene">
            <PageCanvas variant="contact" />
            <div className="pageBody">
              <div className="litPanel">
                <div className="pageHeader">
                  <p className="pageKicker">Contact</p>
                  <h1 ref={headingRef} tabIndex={-1} className="pageTitle">
                    Let’s Connect
                  </h1>
                  <p className="pageSub">Email • GitHub • LinkedIn</p>
                </div>
                <div className="card">
                  <div className="contactRow">
                    <a className="link" href={`mailto:${profile.email}`}>
                      {profile.email}
                    </a>
                    <span className="sep" aria-hidden="true">
                      •
                    </span>
                    <a
                      className="link"
                      href={profile.links.github}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {profile.links.github.replace('https://', '')}
                    </a>
                    <span className="sep" aria-hidden="true">
                      •
                    </span>
                    <a
                      className="link"
                      href={profile.links.linkedin}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {profile.links.linkedin.replace('https://', '')}
                    </a>

                    {resumeUrl ? (
                      <>
                        <span className="sep" aria-hidden="true">
                          •
                        </span>
                        <a
                          className="link"
                          href={resumeUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Resume
                        </a>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="card" style={{ marginTop: 14 }}>
                  <h3 className="cardTitle">Coding Profile</h3>
                  <ul className="bullets">
                    {profile.codingProfile.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        ),
      },
    ],
    [copiedEmail],
  )

  const step = steps[stepIndex] ?? steps[0]

  const totalSteps = steps.length

  useEffect(() => {
    stepIndexRef.current = stepIndex
  }, [stepIndex])

  const animateTo = (nextIndex) => {
    const current = stepIndexRef.current
    const clamped = Math.max(0, Math.min(totalSteps - 1, nextIndex))
    if (clamped === current) return

    const dir = clamped > current ? 'forward' : 'back'
    setDirection(dir)
    setStepIndex(clamped)

    const now = Date.now()
    setPageStack([
      { idx: current, phase: 'leave', dir, k: `leave-${current}-${now}` },
      { idx: clamped, phase: 'enter', dir, k: `enter-${clamped}-${now}` },
    ])

    window.clearTimeout(pageTimerRef.current)
    pageTimerRef.current = window.setTimeout(() => {
      setPageStack([{ idx: clamped, phase: 'idle', dir, k: `idle-${clamped}-${Date.now()}` }])
    }, 560)
  }

  const goNext = () => {
    animateTo(stepIndexRef.current + 1)
  }

  const goBack = () => {
    animateTo(stepIndexRef.current - 1)
  }

  useEffect(() => {
    const id = window.setTimeout(() => {
      const deck = deckRef.current
      const activePage = deck?.querySelector?.('.page.enter, .page.idle')
      try {
        activePage?.scrollTo?.({ top: 0, left: 0, behavior: 'auto' })
      } catch {
        if (activePage) activePage.scrollTop = 0
      }

      try {
        headingRef.current?.focus?.({ preventScroll: true })
      } catch {
        headingRef.current?.focus?.()
      }
    }, 60)
    return () => window.clearTimeout(id)
  }, [stepIndex])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goBack()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const onDeckPointerMove = (e) => {
    const deck = deckRef.current
    if (!deck) return
    const rect = deck.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    deck.style.setProperty('--mx', `${Math.round(x)}px`)
    deck.style.setProperty('--my', `${Math.round(y)}px`)
  }

  const onDeckPointerLeave = () => {
    const deck = deckRef.current
    if (!deck) return
    deck.style.setProperty('--mx', `50%`)
    deck.style.setProperty('--my', `20%`)
  }

  const onDeckPointerDown = (e) => {
    if (e.pointerType !== 'touch') return
    swipeRef.current = { x: e.clientX, y: e.clientY, t: performance.now(), active: true }
  }

  const onDeckPointerUp = (e) => {
    if (!swipeRef.current.active) return
    swipeRef.current.active = false

    const dt = performance.now() - swipeRef.current.t
    const dx = e.clientX - swipeRef.current.x
    const dy = e.clientY - swipeRef.current.y

    if (dt > 700) return
    if (Math.abs(dy) > 60) return

    if (dx < -80) goNext()
    if (dx > 80) goBack()
  }

  return (
    <div className="app">
      <header className="topBar">
        <a className="brand" href="#" onClick={(e) => e.preventDefault()}>
          {profile.name}
        </a>

        <div className="topActions">
          <button
            className="btn ghost small"
            type="button"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-pressed={theme === 'dark'}
            title="Toggle light/dark theme"
          >
            Theme: {theme === 'dark' ? 'Dark' : 'Light'}
          </button>

          <div className="stepper" aria-label="Page progress">
            <span className="stepLabel">
              {stepIndex + 1} / {totalSteps}
            </span>
            <div className="stepTrack" aria-hidden="true">
              <div
                className="stepFill"
                style={{ width: `${((stepIndex + 1) / totalSteps) * 100}%` }}
              />
            </div>
            <span className="stepName">{step.label}</span>
          </div>
        </div>
      </header>

      <main
        ref={deckRef}
        className="deck"
        role="main"
        onPointerMove={onDeckPointerMove}
        onPointerLeave={onDeckPointerLeave}
        onPointerDown={onDeckPointerDown}
        onPointerUp={onDeckPointerUp}
      >
        {pageStack.map((p) => (
          <div
            key={p.k}
            className={`page ${p.dir} ${p.phase}`}
            aria-hidden={p.phase === 'leave' ? 'true' : undefined}
          >
            {steps[p.idx].render()}
          </div>
        ))}
      </main>

      <footer className="controls" aria-label="Navigation controls">
        <button
          className="btn ghost"
          type="button"
          onClick={goBack}
          disabled={stepIndex === 0}
        >
          Back
        </button>
        <button
          className="btn"
          type="button"
          onClick={goNext}
          disabled={stepIndex === totalSteps - 1}
        >
          Next
        </button>
      </footer>
    </div>
  )
}

export default App
