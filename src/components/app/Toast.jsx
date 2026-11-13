import { X } from 'lucide-react'
import { useData } from '../../data/store'

/**
 * One confirmation at a time, with Undo when the action can be reversed.
 * The live region is always mounted so screen readers announce what appears in it.
 */
export default function Toast() {
  const { toast, dismissToast } = useData()

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print pointer-events-none fixed inset-x-4 bottom-20 z-30 flex justify-center md:inset-x-auto md:bottom-6 md:right-6 md:justify-end"
    >
      {toast && (
        <div
          key={toast.id}
          className="toast-in pointer-events-auto flex w-full max-w-md items-center gap-1 rounded-xl bg-ink py-1.5 pl-4 pr-1.5 text-sm text-stone-50 shadow-lg"
        >
          <p className="flex-1 text-pretty py-2 pr-2">{toast.message}</p>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo()
                dismissToast()
              }}
              className="h-11 rounded-md px-3 font-semibold underline underline-offset-4 transition-[background-color,scale] hover:bg-white/10 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-50 md:h-10"
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss"
            className="grid size-11 place-items-center rounded-md text-stone-300 transition-[color,background-color,scale] hover:bg-white/10 hover:text-stone-50 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-50 md:size-10"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
