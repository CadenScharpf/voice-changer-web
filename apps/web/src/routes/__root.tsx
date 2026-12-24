import { createRootRoute, HeadContent, Link, Outlet, Scripts } from '@tanstack/react-router'
import styles from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'VoiceChanger · Voice studio' },
      { name: 'description', content: 'Try eight voice effects, record a clip, and play with a soundboard. VoiceChanger processes your audio in your browser.' },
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
  notFoundComponent: () => <main className="shell"><h1>Page not found</h1><Link to="/">Back to the studio</Link></main>,
})
