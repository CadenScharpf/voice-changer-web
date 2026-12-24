import { createRootRoute, HeadContent, Link, Outlet, Scripts } from '@tanstack/react-router'
import styles from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'VoiceChanger' },
      { name: 'description', content: 'Change your voice live and play soundboard clips in Discord with VoiceChanger for Windows. Try eight effects on a clip in your browser.' },
    ],
    links: [
      { rel: 'stylesheet', href: styles },
      { rel: 'icon', type: 'image/svg+xml', href: '/mark.svg' },
    ],
  }),
  component: () => <html lang="en">
    <head><HeadContent /></head>
    <body><Outlet /><Scripts /></body>
  </html>,
  notFoundComponent: () => <main className="shell"><h1>Page not found</h1><Link to="/" search={{ tab: 'studio' }}>Back to the studio</Link></main>,
})
