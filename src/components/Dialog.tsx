import { tr } from '../i18n'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Dialog({
  suspended,
  title,
  children,
  close,
  className = '',
}: {
  suspended?: boolean
  title: string
  children: ReactNode
  close: () => void
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    if (suspended) return
    dialog.showModal()
    return () => dialog.close()
  }, [suspended])
  return (
    <dialog
      aria-label={title}
      className={className}
      ref={ref}
      onCancel={(event) => {
        event.stopPropagation()
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="dialog-content">
        <button className="round close" aria-label={tr('common.close')} onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  )
}
