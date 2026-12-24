import { createFileRoute, Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { ArrowUpRight, AudioLines, Info, LayoutGrid, LockKeyhole, Play, X } from 'lucide-react'
import { Artwork } from '../artwork'
import { Studio } from '../studio'
import { Soundboard, usePadBank } from '../soundboard'

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { tab?: 'studio' | 'soundboard' } =>
    search.tab === 'studio' || search.tab === 'soundboard' ? { tab: search.tab } : {},
  head: ({ match }) => {
    const titles = {
      studio: 'Voice studio',
      soundboard: 'Soundboard',
      about: 'Live voice changer for Discord on Windows',
    }
    return { meta: [{ title: 'VoiceChanger · ' + titles[match.search.tab ?? 'about'] }] }
  },
  component: App,
})

const github = 'https://github.com/CadenScharpf/VoiceChanger'

function Windows() {
  return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
    <path d="M0 0h7.3v7.3H0zm8.7 0H16v7.3H8.7zM0 8.7h7.3V16H0zm8.7 0H16V16H8.7z" />
  </svg>
}

function About() {
  return <>
    <section className="hero intro">
      <div className="intro-copy">
        <p className="platform"><Windows /> VoiceChanger for Windows</p>
        <h1>Change your voice <br /><span>live on Discord</span></h1>
        <p className="summary">Switch voices and play clips mid-call. VoiceChanger sends your mic and soundboard to Discord through one virtual cable.</p>
        <div className="intro-actions">
          <a className="setup" href={github + '#run-from-source'} target="_blank" rel="noreferrer">
            Windows setup guide <ArrowUpRight />
          </a>
          <Link to="/" search={{ tab: 'studio' }}><Play fill="currentColor" /> Try browser demo</Link>
        </div>
      </div>
      <Artwork id="robot" />
      <img className="discord-logo" src="/discord.svg" alt="" />
      <div className="voice-bubble" aria-hidden="true">
        {[12, 24, 16, 35, 48, 25, 17, 33, 22, 12, 17].map((height, i) =>
          <i key={i} style={{ height: height + '%' }} />)}
      </div>
    </section>
    <section className="features" aria-labelledby="features-heading">
      <h2 id="features-heading">Inside the desktop app</h2>
      <div className="feature-list">
        <article>
          <img src="/art/radio.webp" width="72" height="72" alt="" />
          <h3>Live voice effects</h3>
          <p>Switch from Robot to Radio with a shortcut. Adjust the pitch and save your favorite settings.</p>
        </article>
        <article>
          <img src="/art/soundboard.webp" width="72" height="72" alt="" />
          <h3>Soundboard shortcuts</h3>
          <p>Trigger clips without leaving your game. Set separate volumes for your headphones and Discord.</p>
        </article>
        <article>
          <img src="/art/natural.webp" width="72" height="72" alt="" />
          <h3>Private preview</h3>
          <p>Listen in your headphones with <strong>Preview</strong>. On a call, edit your voice and choose <strong>Apply live</strong> to share the change.</p>
        </article>
      </div>
    </section>
    <section className="discord-setup">
      <img src="/desktop.png" alt="VoiceChanger on Windows with Robot live and Helium selected as a draft" width="1400" height="880" loading="lazy" />
      <div>
        <h2>Connect to Discord</h2>
        <ol>
          <li>Run the app on Windows 11 with Python 3.12 and install <a href="https://vb-audio.com/Cable/" target="_blank" rel="noreferrer">VB-CABLE</a>.</li>
          <li>Leave any calls, open <strong>Discord setup</strong> in VoiceChanger, select your mic and headphones, then test the cable.</li>
          <li>In Discord’s <strong>Voice &amp; Video</strong> settings, choose <strong>CABLE Output</strong> as your input and your headphones as the output.</li>
          <li>Choose a voice in VoiceChanger and click <strong>Send to Discord</strong>. Press <strong>Esc</strong> to stop sending.</li>
        </ol>
        <a href={github + '#run-from-source'} target="_blank" rel="noreferrer">Open setup guide <ArrowUpRight /></a>
      </div>
    </section>
  </>
}

function App() {
  const { tab } = Route.useSearch()
  // Mount the studio on first use and retain recordings across tab changes.
  const [studioOpened, setStudioOpened] = useState(tab === 'studio')
  if (tab === 'studio' && !studioOpened) setStudioOpened(true)
  const dialog = useRef<HTMLDialogElement>(null)
  const bank = usePadBank()
  return <>
    <header className="top">
      <div className="shell top-inner">
        <Link to="/" search={{}} className="brand"><img src="/mark.svg" width="35" height="35" alt="" />VoiceChanger</Link>
        <nav aria-label="Main">
          <Link to="/" search={{}} className={!tab ? 'current' : ''} activeOptions={{ exact: true }}>
            <Info /> About
          </Link>
          <Link to="/" search={{ tab: 'studio' }} className={tab === 'studio' ? 'current' : ''}>
            <AudioLines /> Voice studio
          </Link>
          <Link to="/" search={{ tab: 'soundboard' }} className={tab === 'soundboard' ? 'current' : ''}>
            <LayoutGrid /> Soundboard
          </Link>
        </nav>
        <div className="links">
          <a className="github" href={github} target="_blank" rel="noreferrer" aria-label="VoiceChanger on GitHub">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true">
              <path d="M12 .5a12 12 0 0 0-3.79 23.38c.6.11.82-.26.82-.58v-2.23c-3.34.72-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.84 2.8 1.31 3.49 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.3c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z"/>
            </svg><span>GitHub</span>
          </a>
          <button className="windows" onClick={() => dialog.current?.showModal()}>
            <Windows />Windows app
          </button>
        </div>
      </div>
    </header>
    <main className="shell">
      {!tab && <About />}
      {studioOpened && <Studio active={tab === 'studio'} bank={bank} />}
      <Soundboard active={tab === 'soundboard'} bank={bank} />
    </main>
    <footer className="shell">
      <span><LockKeyhole />{tab ? 'Audio stays on your device' : 'Voice effects run locally on Windows'}</span>
      <a href="https://cadenscharpf.com" target="_blank" rel="noreferrer">Built by Caden Scharpf <ArrowUpRight /></a>
    </footer>
    <dialog ref={dialog} aria-labelledby="desktop-heading" onClick={e => { if (e.target === dialog.current) dialog.current.close() }}>
      <section>
        <button className="icon close" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        <img src="/art/natural.webp" width="78" height="78" alt="" />
        <h2 id="desktop-heading">VoiceChanger for Windows</h2>
        <p>Open <strong>Discord setup</strong> to connect your mic. Choose <strong>Preview</strong> and try a voice privately, then select <strong>Apply voice</strong> or <strong>Cancel</strong>.</p>
        <p>The Windows app also supports local AI voices, global shortcuts and an in-game overlay. This browser demo works on clips and keeps its shortcuts in this tab.</p>
        <p>The Windows 11 preview runs from source with Python 3.12.</p>
        <a className="windows" href={github + '#run-from-source'} target="_blank" rel="noreferrer">Open setup guide <ArrowUpRight /></a>
      </section>
    </dialog>
  </>
}
