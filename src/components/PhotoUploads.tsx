import { tr, type Message } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Star, X } from 'lucide-react'
import { ApiError, userJournal } from '../data/userJournal'
import type { UserTrip } from '../domain/journal'
import '../styles/photos.css'

export type Selection = { key: string; file: File; stop: string }
export type Upload = Selection & { cover: boolean; tripId: string; place: string }
type Task = Upload & { progress: number; error?: Message }
// Serialize fallbacks to avoid holding several full-resolution HEIC buffers.
let previews = Promise.resolve()
export function Preview({ file }: { file: File }) {
  const [url, set] = useState('')
  const [fallback, decode] = useState(false)
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (!fallback) {
      const src = URL.createObjectURL(file)
      set(src)
      return () => URL.revokeObjectURL(src)
    }
    let disposed = false
    let cancel: (() => void) | undefined
    let src = ''
    previews = previews
      .then(
        () =>
          new Promise<void>((resolve) => {
            if (disposed) return resolve()
            const worker = new Worker(new URL('./heicPreview.worker.ts', import.meta.url), {
              type: 'module',
            })
            const timer = setTimeout(() => finish(null), 30000)
            function finish(blob: Blob | null) {
              clearTimeout(timer)
              worker.terminate()
              if (!disposed) {
                if (blob) {
                  src = URL.createObjectURL(blob)
                  set(src)
                } else fail(true)
              }
              resolve()
            }
            cancel = () => finish(null)
            worker.onmessage = (e) => finish(e.data)
            worker.onerror = () => finish(null)
            worker.postMessage(file)
          }),
      )
      .catch(() => fail(true))
    return () => {
      disposed = true
      cancel?.()
      if (src) URL.revokeObjectURL(src)
    }
  }, [file, fallback])
  return failed ? (
    <span>{file.name}</span>
  ) : url ? (
    <img
      loading="lazy"
      alt={file.name}
      src={url}
      onError={() => {
        if (!fallback && /heic|heif/i.test(file.type || file.name)) {
          set('')
          decode(true)
        } else fail(true)
      }}
    />
  ) : null
}
export function FileButton({ add }: { add: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        style={{ display: 'none' }}
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) add(files)
        }}
      />
      <button
        className="text-action photo-add"
        type="button"
        onClick={() => input.current?.click()}
      >
        <ImagePlus size={16} /> {tr('upload.addPhotos')}
      </button>
    </>
  )
}
export function DraftPhotos({
  stop,
  stops,
  items,
  change,
  cover,
  choose,
  existing,
}: {
  stop: string
  stops: { key: string; name: string }[]
  items: Selection[]
  change: (items: Selection[]) => void
  cover?: string
  choose: (id: string) => void
  existing?: UserTrip
}) {
  const local = items.filter((item) => item.stop === stop)
  const saved = existing?.stops.find((s) => s.id === stop)?.photoIds ?? []
  const [error, setError] = useState<Message | ''>('')
  return (
    <>
      <div className="photo-grid">
        {saved.map((id) => (
          <button
            type="button"
            key={id}
            aria-label={tr('upload.chooseSavedCover')}
            aria-pressed={cover === id}
            onClick={() => choose(id)}
          >
            <img src={'/api/v1/photos/' + id + '/thumbnail'} alt="" />
            {cover === id && <span>{tr('photo.coverBadge')}</span>}
          </button>
        ))}
        {local.map((item) => (
          <div key={item.key}>
            <div className="photo-preview">
              <Preview file={item.file} />
              <button
                type="button"
                aria-label={tr('upload.removePhoto')}
                onClick={() => change(items.filter((i) => i !== item))}
              >
                <X size={15} />
              </button>
            </div>
            <button
              type="button"
              className="draft-cover"
              aria-pressed={cover === item.key}
              onClick={() => choose(item.key)}
            >
              <Star size={13} fill={cover === item.key ? 'currentColor' : 'none'} />{' '}
              {tr('photo.cover')}
            </button>
            {stops.length > 1 && (
              <select
                aria-label={tr('upload.moveSelectedPhoto')}
                value={stop}
                onChange={(e) =>
                  change(items.map((i) => (i === item ? { ...i, stop: e.target.value } : i)))
                }
              >
                {stops.map((s, i) => (
                  <option key={s.key} value={s.key}>
                    {i + 1}. {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>
      <FileButton
        add={(files) => {
          const valid = files.filter((f) => f.size > 0 && f.size <= 25 * 1024 * 1024)
          setError(valid.length === files.length ? '' : 'upload.choosePhotosUpTo25Mib')
          change([...items, ...valid.map((file) => ({ key: crypto.randomUUID(), file, stop }))])
        }}
      />
      {error && <p role="alert">{tr(error)}</p>}
    </>
  )
}

function send(task: Task, progress: (value: number) => void, signal: AbortSignal) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/v1/stops/' + task.stop + '/photos' + (task.cover ? '?cover=1' : ''))
    xhr.setRequestHeader('Idempotency-Key', task.key)
    xhr.timeout = 180000
    xhr.responseType = 'json'
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.floor((100 * e.loaded) / e.total))
    }
    xhr.onload = () => {
      if (xhr.status === 401) window.dispatchEvent(new Event('globemory-expired'))
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.id) resolve(xhr.response.id)
      else reject(new ApiError(xhr.status, xhr.response?.code ?? 'FAILED'))
    }
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(Error())
    const body = new FormData()
    body.append('file', task.file, 'photo')
    signal.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(body)
  })
}

export function usePhotoUploads(trips: UserTrip[], publish: (trip: UserTrip) => void) {
  const [tasks, set] = useState<Task[]>([])
  const active = useRef(new Map<string, AbortController>())
  const reads = useRef(new Map<string, number>())
  const refresh = async (id: string) => {
    const n = (reads.current.get(id) ?? 0) + 1
    reads.current.set(id, n)
    const trip = await userJournal.getTrip(id)
    if (reads.current.get(id) === n) publish(trip)
  }
  useEffect(
    () => () => {
      for (const controller of active.current.values()) controller.abort()
    },
    [],
  )
  const pending = trips
    .filter((t) =>
      t.stops.some((s) =>
        s.photos?.some((p) => p.status === 'processing' || p.status === 'pending'),
      ),
    )
    .map((t) => t.id)
    .join(',')
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => {
      for (const id of pending.split(',')) void refresh(id).catch(() => {})
    }, 2500)
    return () => clearInterval(timer)
  }, [pending])
  useEffect(() => {
    if (!tasks.length) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [tasks.length])
  function remove(key: string) {
    set((all) => all.filter((t) => t.key !== key))
  }
  function update(key: string, changes: Partial<Task>) {
    set((all) => all.map((t) => (t.key === key ? { ...t, ...changes } : t)))
  }
  useEffect(() => {
    for (const task of tasks) {
      if (active.current.size >= 2) break
      if (task.error || active.current.has(task.key)) continue
      const controller = new AbortController()
      active.current.set(task.key, controller)
      async function run() {
        try {
          const id = await send(
            task,
            (progress) => update(task.key, { progress }),
            controller.signal,
          )
          for (;;) {
            if (controller.signal.aborted) return
            const photo = await userJournal.photo(id)
            if (photo.status === 'ready' || photo.status === 'failed') {
              await refresh(task.tripId)
              if (photo.status === 'failed') throw new ApiError(415, 'INVALID')
              remove(task.key)
              break
            }
            await new Promise((resolve) => setTimeout(resolve, 900))
          }
        } catch (e) {
          if (controller.signal.aborted) return
          const status = e instanceof ApiError ? e.status : 0
          update(task.key, {
            error:
              status === 413
                ? 'upload.storageOrSizeLimitReached'
                : status === 415
                  ? 'upload.cannotDecodePhoto'
                  : status === 404
                    ? 'upload.placeRemoved'
                    : status === 507
                      ? 'upload.serverFull'
                      : 'upload.uploadFailed',
          })
        } finally {
          active.current.delete(task.key)
        }
      }
      void run()
    }
  }, [tasks])
  const [total, count] = useState(0)
  function enqueue(items: Upload[]) {
    count(tasks.length ? total + items.length : items.length)
    set((all) => [...all, ...items.map((t) => ({ ...t, progress: 0 }))])
  }
  const panel = tasks.length > 0 && (
    <div className="photo-uploads">
      <p role="status">{tr('common.uploaded', { done: total - tasks.length, total })} </p>
      <progress
        max={total * 100}
        value={(total - tasks.length) * 100 + tasks.reduce((n, t) => n + t.progress, 0)}
      />
      {tasks.map((t) => (
        <div key={t.key}>
          <span>
            {t.place} · {t.file.name}
          </span>
          {t.error ? (
            <>
              {tr(t.error)}{' '}
              <button onClick={() => update(t.key, { progress: 0, error: undefined })}>
                {tr('upload.retry')}
              </button>
              <button
                aria-label={tr('upload.dismissUpload')}
                onClick={() => {
                  remove(t.key)
                  count(total - 1)
                }}
              >
                ×
              </button>
            </>
          ) : t.progress === 100 ? (
            tr('upload.processing')
          ) : (
            t.progress + '%'
          )}
        </div>
      ))}
    </div>
  )
  return {
    enqueue,
    panel,
    refresh,
    busy: (id: string) =>
      tasks.some((t) => t.tripId === id && !t.error) || pending.split(',').includes(id),
  }
}
