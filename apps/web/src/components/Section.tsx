import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

/** Titled, foldable block of a side panel. Folding hides its content without unmounting it. */
export default function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group border-b border-white/10 last:border-0">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-neutral-100 hover:bg-white/8 [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden className="size-4 text-neutral-400 transition-transform group-open:rotate-90" />
        {title}
      </summary>
      <div className="space-y-3 px-4 pt-1 pb-4">{children}</div>
    </details>
  )
}
