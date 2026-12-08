'use client'
import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { TbExternalLink, TbMinus, TbPlus, TbZoomReset } from "react-icons/tb"
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist"
import type { PageBox } from "@/lib/documentExtractions/types"
import { enclosing, findQuote, type TextRun } from "@/lib/documentExtractions/quoteMatch"

// The document next to its facts on the review screen. Shows where the fact a person picked comes from:
// the box the agent gave, or else its quote found in the page's text, or else at least its page.

export type ViewerTarget = { id: string; page: number | null; box?: PageBox; quote: string; pageLabel: string | null }
export type ViewerMark = { id: string; page: number; box: PageBox }

type PageSize = { width: number; height: number }
type Highlight = { factId: string; page: number; boxes: PageBox[] } | { factId: string; page: number | null; boxes: null }

// pdf.js parses documents in a worker. Created with `new Worker(new URL(...))` so webpack builds the worker as
// its own chunk; handing pdf.js a URL to the .mjs instead breaks the production build's minifier.
let pdfjsLoading: Promise<typeof import("pdfjs-dist")> | null = null
const loadPdfjs = () => {
  pdfjsLoading ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" })
    return pdfjs
  })
  return pdfjsLoading
}

// A page's text as runs placed in page fractions, for finding quotes.
const textRuns = async (pdfjs: typeof import("pdfjs-dist"), page: PDFPageProxy): Promise<TextRun[]> => {
  const viewport = page.getViewport({ scale: 1 })
  const content = await page.getTextContent()
  const runs: TextRun[] = []
  for (const item of content.items) {
    if (!("str" in item) || !item.str) continue
    const tx = pdfjs.Util.transform(viewport.transform, item.transform)
    const height = Math.hypot(tx[2], tx[3])
    runs.push({ str: item.str, x: tx[4] / viewport.width, y: (tx[5] - height) / viewport.height, width: (item.width * viewport.scale) / viewport.width, height: height / viewport.height })
  }
  return runs
}

const percent = (box: PageBox) => ({ left: `${box.x0 * 100}%`, top: `${box.y0 * 100}%`, width: `${(box.x1 - box.x0) * 100}%`, height: `${(box.y1 - box.y0) * 100}%` })

const PAD = 0.004

const Overlay = ({ highlight, marks, page, onPick }: { highlight: Highlight | null; marks: ViewerMark[]; page: number; onPick: (id: string) => void }) => (
  <>
    {marks
      .filter((m) => m.page === page && m.id !== highlight?.factId)
      .map((m) => (
        <button
          key={m.id}
          type="button"
          aria-label="Show this fact"
          onClick={() => onPick(m.id)}
          className="absolute rounded-sm border border-dashed border-warning/70 bg-warning/5 hover:bg-warning/20"
          style={percent(m.box)}
        />
      ))}
    {highlight?.page === page &&
      highlight.boxes?.map((b, i) => (
        <div
          key={`${highlight.factId}-${i}`}
          className="pointer-events-none absolute animate-[pulse_1s_ease-in-out_2] rounded-sm bg-yellow-300/40 ring-2 ring-amber-500 mix-blend-multiply"
          style={percent({ x0: Math.max(b.x0 - PAD, 0), y0: Math.max(b.y0 - PAD, 0), x1: Math.min(b.x1 + PAD, 1), y1: Math.min(b.y1 + PAD, 1) })}
        />
      ))}
    {highlight?.page === page && !highlight.boxes && <div className="pointer-events-none absolute inset-0 ring-4 ring-inset ring-amber-500/70" />}
  </>
)

const PdfPage = ({ doc, index, size, scale, children }: { doc: PDFDocumentProxy; index: number; size: PageSize; scale: number; children: React.ReactNode }) => {
  const wrapper = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = wrapper.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { rootMargin: "600px 0px" })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible || !canvas.current) return
    let task: RenderTask | null = null
    let cancelled = false
    doc.getPage(index + 1).then((page) => {
      if (cancelled || !canvas.current) return
      const ratio = window.devicePixelRatio || 1
      const viewport = page.getViewport({ scale: scale * ratio })
      const c = canvas.current
      c.width = Math.floor(viewport.width)
      c.height = Math.floor(viewport.height)
      task = page.render({ canvasContext: c.getContext("2d")!, viewport })
      task.promise.catch(() => {})
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [doc, index, scale, visible])

  return (
    <div ref={wrapper} data-page={index} className="relative shrink-0 bg-white shadow" style={{ width: size.width * scale, height: size.height * scale }}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      {children}
    </div>
  )
}

const PdfViewer = ({ url, target, marks, onPick }: { url: string; target: ViewerTarget | null; marks: ViewerMark[]; onPick: (id: string) => void }) => {
  const scroller = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [sizes, setSizes] = useState<PageSize[]>([])
  const [error, setError] = useState<string | null>(null)
  const [width, setWidth] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [highlight, setHighlight] = useState<Highlight | null>(null)
  const runsCache = useRef(new Map<number, Promise<TextRun[]>>())

  useEffect(() => {
    let cancelled = false
    let loaded: PDFDocumentProxy | null = null
    setDoc(null)
    setError(null)
    runsCache.current.clear()
    loadPdfjs()
      .then((pdfjs) => pdfjs.getDocument({ url, disableRange: true }).promise)
      .then(async (d) => {
        loaded = d
        const pages = await Promise.all(Array.from({ length: d.numPages }, (_, i) => d.getPage(i + 1)))
        if (cancelled) return
        setSizes(pages.map((p) => {
          const v = p.getViewport({ scale: 1 })
          return { width: v.width, height: v.height }
        }))
        setDoc(d)
      })
      .catch(() => !cancelled && setError("The document couldn't be opened."))
    return () => {
      cancelled = true
      loaded?.destroy()
    }
  }, [url])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const fit = sizes.length && width ? (width - 32) / Math.max(...sizes.map((s) => s.width)) : 1
  const scale = fit * zoom

  // where the picked fact is: its box, else its quote in the page text, else just its page
  useEffect(() => {
    if (!doc || !target) return setHighlight(null)
    const page = target.page !== null && target.page < doc.numPages ? target.page : null
    if (page === null) return setHighlight({ factId: target.id, page: null, boxes: null })
    if (target.box) return setHighlight({ factId: target.id, page, boxes: [target.box] })
    let cancelled = false
    if (!runsCache.current.has(page)) runsCache.current.set(page, Promise.all([loadPdfjs(), doc.getPage(page + 1)]).then(([pdfjs, p]) => textRuns(pdfjs, p)))
    runsCache.current
      .get(page)!
      .then((runs) => !cancelled && setHighlight({ factId: target.id, page, boxes: findQuote(runs, target.quote) }))
      .catch(() => !cancelled && setHighlight({ factId: target.id, page, boxes: null }))
    return () => {
      cancelled = true
    }
  }, [doc, target])

  // bring the highlight into view, a third of the way down the pane
  const scrollTo = useCallback(() => {
    const el = scroller.current
    if (!el || !highlight || highlight.page === null || !sizes[highlight.page]) return
    const pageEl = el.querySelector<HTMLElement>(`[data-page="${highlight.page}"]`)
    if (!pageEl) return
    const y = highlight.boxes ? enclosing(highlight.boxes).y0 * sizes[highlight.page].height * scale : 0
    el.scrollTo({ top: pageEl.offsetTop + y - el.clientHeight / 3, behavior: "smooth" })
  }, [highlight, sizes, scale])
  useEffect(scrollTo, [highlight]) // eslint-disable-line react-hooks/exhaustive-deps

  const missed = target && highlight?.factId === target.id && !highlight.boxes

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-base-300 px-2 py-1">
        <span className="px-1 text-xs text-base-content/60">{doc ? `${doc.numPages} page${doc.numPages === 1 ? "" : "s"}` : ""}</span>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" className="btn btn-ghost btn-xs btn-square" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label="Zoom out"><TbMinus /></button>
          <span className="w-10 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
          <button type="button" className="btn btn-ghost btn-xs btn-square" onClick={() => setZoom((z) => Math.min(4, z + 0.25))} aria-label="Zoom in"><TbPlus /></button>
          <button type="button" className="btn btn-ghost btn-xs btn-square" onClick={() => setZoom(1)} aria-label="Fit width" title="Fit width"><TbZoomReset /></button>
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-xs btn-square" aria-label="Open in a new tab" title="Open in a new tab"><TbExternalLink /></a>
        </div>
      </div>
      {missed && (
        <div className="border-b border-warning/30 bg-warning/10 px-3 py-2 text-xs">
          {highlight.page === null ? "The agent didn't say which page this is on." : `Couldn't place the quote on ${target.pageLabel ?? `p. ${highlight.page + 1}`}; the page is outlined.`}{" "}
          Look for: <q className="italic">{target.quote}</q>
        </div>
      )}
      <div ref={scroller} className="relative flex-1 overflow-auto bg-base-300/60 p-4">
        {error ? (
          <p className="p-6 text-center text-sm text-error">{error}</p>
        ) : !doc ? (
          <p className="p-6 text-center text-sm text-base-content/60"><span className="loading loading-spinner loading-sm" /> Opening the document…</p>
        ) : (
          <div className="flex w-max min-w-full flex-col items-center gap-4">
            {sizes.map((size, i) => (
              <PdfPage key={i} doc={doc} index={i} size={size} scale={scale}>
                <Overlay highlight={highlight} marks={marks} page={i} onPick={onPick} />
              </PdfPage>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// An image document (a photographed COA, say): one page, highlighted only where the agent gave a box.
const ImageViewer = ({ url, name, target, marks, onPick }: { url: string; name: string; target: ViewerTarget | null; marks: ViewerMark[]; onPick: (id: string) => void }) => {
  const highlight: Highlight | null = target ? (target.box ? { factId: target.id, page: 0, boxes: [target.box] } : { factId: target.id, page: 0, boxes: null }) : null
  return (
    <div className="flex h-full flex-col">
      {target && !target.box && (
        <div className="border-b border-warning/30 bg-warning/10 px-3 py-2 text-xs">Look for: <q className="italic">{target.quote}</q></div>
      )}
      <div className="flex-1 overflow-auto bg-base-300/60 p-4">
        <div className="relative mx-auto w-fit bg-white shadow">
          <Image src={url} alt={name} width={1200} height={1600} unoptimized className="block h-auto max-w-full" />
          <Overlay highlight={highlight} marks={marks} page={0} onPick={onPick} />
        </div>
      </div>
    </div>
  )
}

const DocumentViewer = ({ url, mimeType, name, target, marks, onPick }: { url: string; mimeType: string; name: string; target: ViewerTarget | null; marks: ViewerMark[]; onPick: (id: string) => void }) => {
  if (mimeType === "application/pdf") return <PdfViewer url={url} target={target} marks={marks} onPick={onPick} />
  if (mimeType.startsWith("image/")) return <ImageViewer url={url} name={name} target={target} marks={marks} onPick={onPick} />
  return <p className="p-6 text-center text-sm text-base-content/60">No preview for this file type.</p>
}

export default DocumentViewer
