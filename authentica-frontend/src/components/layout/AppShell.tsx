import type { ReactNode } from 'react'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

interface AppShellProps {
  title: string
  children: ReactNode
}

export default function AppShell({ title, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar title={title} />
        <main className="flex-1 px-6 py-6 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  )
}
