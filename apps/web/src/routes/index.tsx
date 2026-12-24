import { createFileRoute, Link } from '@tanstack/react-router'
import { useRef } from 'react'
import { ArrowUpRight, AudioLines, LayoutGrid, LockKeyhole, X } from 'lucide-react'
import { Studio } from '../studio'
import { Soundboard, usePadBank } from '../soundboard'

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { tab?: 'soundboard' } =>
    search.tab === 'soundboard' ? { tab: 'soundboard' } : {},
  head: ({ match }) => ({
    meta: [{ title: 'VoiceChanger · ' + (match.search.tab ? 'Soundboard' : 'Voice studio') }],
  }),
  component: App,
})

const github = 'https://github.com/CadenScharpf/VoiceChanger'

function Windows() {
  return <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
    <path d="M0 0h7.3v7.3H0zm8.7 0H16v7.3H8.7zM0 8.7h7.3V16H0zm8.7 0H16V16H8.7z" />
  </svg>
}

function App() {
  const board = Route.useSearch().tab === 'soundboard'
  const dialog = useRef<HTMLDialogElement>(null)
  const bank = usePadBank()
  return <>
    <header className="top">
      <div className="shell top-inner">
        <Link to="/" search={{}} className="brand"><img src="/mark.svg" width="35" height="35" alt="" />VoiceChanger</Link>
        <nav aria-label="Demo">
          <Link to="/" search={{}} className={!board ? 'current' : ''} activeOptions={{ exact: true }}>
            <AudioLines /> Voice studio
          </Link>
          <Link to="/" search={{ tab: 'soundboard' }} className={board ? 'current' : ''}>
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
      <Studio active={!board} bank={bank} />
      <Soundboard active={board} bank={bank} />
    </main>
    <footer className="shell">
      <span><LockKeyhole />Audio stays on your device</span>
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
