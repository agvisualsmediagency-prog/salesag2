import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AG Visuals — War Room',
  description: 'AG Visuals Sales Dashboard',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
