import { useWordVoice } from '../hooks/useWordVoice'
import { subscribeFeed, feedVersion } from '../malbitFeed'
import { openSchool } from '../school/open'
import { starAt, ink, readingLine } from '../lib/malbit'
import { MalbitText } from '../components/MalbitText'
import { shelfLink } from '../data/bookGroups'
import { DiscoveryNotice } from '../components/DiscoveryNotice'
import { useDiscoveries } from '../hooks/useDiscoveries'
import { useTypingInput } from '../hooks/useTypingInput'
import { startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { OverlayTypingPanel } from '../components/OverlayTypingPanel'
import { PlayTargetSentence } from '../components/PlayTargetSentence'
import { TypingInline } from '../components/TypingInline'
import { TypingPanel } from '../components/TypingPanel'
import { UserLogoutButton } from '../components/UserLogoutButton'
import { SentenceNavBar } from '../components/SentenceNavBar'
import { SentencePickerModal } from '../components/SentencePickerModal'
import {
  SentenceNavNextDesktop,
  SentenceNavNextOverlay,
  SentenceNavPrevDesktop,
  SentenceNavPrevOverlay,
} from '../components/SentenceSideNav'
import { VisualStage } from '../components/VisualStage'
import { TypingStatsBar } from '../components/TypingStatsBar'
import { useSwipeSentences } from '../hooks/useSwipeSentences'
import { useTypingStats } from '../hooks/useTypingStats'
import { getLibraryBook } from '../data/libraryBooks'
import { loadCatalogPack } from '../lib/loadCatalogPack'
import { preloadPlayImages } from '../lib/preloadPlayImages'
import { useVisualViewportLayout } from '../hooks/useKeyboardInset'
import { useMobileStageHeight } from '../hooks/useMobileStageHeight'
import { useTimelinePlayback } from '../hooks/useTimelinePlayback'
import { useChunkVisualLayers } from '../hooks/useChunkVisualLayers'
import { mergePlayLayers } from '../lib/mergePlayLayers'
import { usePanelReplay } from '../hooks/usePanelReplay'
import { usePlaybackTyping } from '../hooks/usePlaybackTyping'
import { bookUsesChunkVisuals } from '../lib/storyVisualDictionary'
import { useTimelineFrameAudio } from '../hooks/useTimelineFrameAudio'
import { usePicbookTimelineStore } from '../state/picbookTimelineStore'
import { fetchPublishedBookTimelines } from '../lib/publishedTimelineFirebase'
import { usePlaySessionStore } from '../state/playSessionStore'
import { canOpenBook, useAccessContext } from '../lib/bookAccess'
import { TRIAL_SENTENCE_COUNT } from '../data/passProducts'
import { useTypingRecordStore } from '../state/typingRecordStore'
import { FullscreenButton, FullscreenGuide } from '../components/Fullscreen'
import { useFullscreen } from '../hooks/useFullscreen'
import { BICHUM_HOME } from '../lib/cutover'
import { updateReview, type ReviewSheet } from '../lib/reviewBook'
import { clearReadingPlace, readingPlace, saveReadingPlace } from '../lib/readingPlace'
import { useReaderKey } from '../hooks/useReadingPlace'
import { useReviewWatch } from '../hooks/useReviewShelf'
import { activeChild, readerLabel } from '../lib/familyProfile'
import { studyPulse } from '../lib/studyPulse'
import { useUserAccountStore } from '../state/userAccountStore'
import type { LayerState, ReadingPack } from '../types/pack'

type Exit = { to: string; label: string }

function ExitLink({ exit, className }: { exit: Exit; className: string }) {
  return exit.to === BICHUM_HOME
    ? <a href={BICHUM_HOME} className={className}>{exit.label}</a>
    : <Link to={exit.to} className={className}>{exit.label}</Link>
}

function PlayActions({
  complete,
  lastSentence,
  progressPct,
  onNext,
  minimal = false,
  epilogueLabel = '교훈 보기',
  epilogueShown = false,
  onShowEpilogue,
  onDarkStage = false,
  exit,
}: {
  complete: boolean
  lastSentence: boolean
  progressPct: number
  onNext: () => void
  minimal?: boolean
  epilogueLabel?: string
  epilogueShown?: boolean
  onShowEpilogue?: () => void
  onDarkStage?: boolean
  exit: Exit
}) {
  return (
    <>
      {minimal && onDarkStage ? null : (
        <div
          className={`mt-2 h-1 overflow-hidden rounded-full ${onDarkStage ? 'bg-white/25' : 'bg-stone-100'}`}
        >
          <div
            className="h-full rounded-full bg-amber-500 transition-[width] duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
      <div
        className={`flex flex-wrap items-center justify-center gap-2 ${minimal ? (epilogueShown ? 'mt-0' : 'mt-1') : 'mt-3 sm:mt-4'}`}
      >
        {complete ? (
          epilogueShown ? (
            <button
              type="button"
              className="rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-900 disabled:opacity-40"
              disabled={lastSentence}
              onClick={onNext}
            >
              {lastSentence ? (minimal ? '끝' : '마지막 문장입니다') : minimal ? '다음 →' : '다음 문장으로 →'}
            </button>
          ) : onShowEpilogue ? (
            <button
              type="button"
              className="rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-900"
              onClick={onShowEpilogue}
            >
              {epilogueLabel} →
            </button>
          ) : (
            <button
              type="button"
              className="rounded-xl bg-amber-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-amber-900 disabled:opacity-40"
              disabled={lastSentence}
              onClick={onNext}
            >
              {lastSentence ? (minimal ? '끝' : '마지막 문장입니다') : minimal ? '다음 →' : '다음 문장 →'}
            </button>
          )
        ) : minimal ? null : (
          <p className="text-xs text-stone-500">문장을 끝까지 맞게 입력하면 다음으로 갈 수 있어요.</p>
        )}
        {lastSentence && complete ? (
          <ExitLink
            exit={exit}
            className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
          />
        ) : null}
      </div>
    </>
  )
}

type ReviewStep = {
  page: ReviewSheet
  sample: boolean
  memory: boolean
  index: number
  total: number
  next: () => void
}

export default function PlayPage({ school = false }: { school?: boolean }) {
  const screen = useFullscreen()
  const owner = useReaderKey()
  useReviewWatch(owner)
  return <PlayReader key={owner} school={school} screen={screen} />
}

// A review can change source books without exiting fullscreen between pages.
export function PlayReader({ school, review, screen }: {
  school: boolean
  review?: ReviewStep
  screen: ReturnType<typeof useFullscreen>
}) {
  const params = useParams<{ bookId: string }>()
  const sheet = review?.page
  const sample = review?.sample
  const bookId = sheet?.bookId ?? params.bookId
  const navigate = useNavigate()
  const activeAccount = useUserAccountStore((s) => s.getActiveAccount())
  const placeOwner = useReaderKey()
  const profileName = readerLabel(activeAccount?.uid) ?? activeAccount?.name
  const access = useAccessContext()
  const catalogBook = bookId ? getLibraryBook(bookId) : undefined
  const trial = !catalogBook || !canOpenBook(catalogBook, access)
  const backToBooks = school ? '/school/books' : review ? (access.loggedIn ? '/bookshelf' : '/') : catalogBook ? shelfLink(catalogBook, access.loggedIn && !trial) : '/'
  const exit: Exit = trial
    ? { to:BICHUM_HOME,label:'통합 홈으로' }
    : { to:backToBooks,label:school?'우리 반 책장으로':'책장으로' }
  const addRecord = useTypingRecordStore((s) => s.addRecord)
  /** 같은 문장에서 엔터를 여러 번 눌러도 기록은 한 번만 */
  const recordedSentenceRef = useRef<string | null>(null)
  const fullscreenActive = screen.active
  const setSession = usePlaySessionStore((s) => s.setSession)
  const { inset: keyboardInset, height: vvHeight, keyboard } = useVisualViewportLayout()

  const [pack, setPack] = useState<ReadingPack | null>(null)
  const [resumed, setResumed] = useState(false)
  const [sentenceIndex, setSentenceIndex] = useState(0)
  const [epilogueShown, setEpilogueShown] = useState(false)
  const [focusToken, setFocusToken] = useState(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sentencePickerOpen, setSentencePickerOpen] = useState(false)
  const lastPlayLayersRef = useRef<LayerState[]>([])

  const overlayStageRatio = pack?.typingStyle === 'minimal' ? 0.4 : 0.34
  const stackedRatio = fullscreenActive ? 0.46 : 0.38
  const mobileStackedStagePx = useMobileStageHeight(vvHeight, keyboardInset, true, stackedRatio)
  const mobileOverlayStagePx = useMobileStageHeight(
    vvHeight,
    keyboardInset,
    true,
    fullscreenActive ? overlayStageRatio + 0.08 : overlayStageRatio,
  )

  useEffect(() => {
    document.documentElement.classList.add('play-active')
    return () => {
      document.documentElement.classList.remove('play-active')
      document.documentElement.classList.remove('play-immersive')
    }
  }, [])

  /** 모바일 연출 높이 — CSS 변수로만 적용(lg 이상 레이아웃 유지) */
  useEffect(() => {
    const root = document.documentElement
    if (mobileStackedStagePx != null) {
      root.style.setProperty('--play-stacked-stage-h', `${mobileStackedStagePx}px`)
      root.style.setProperty('--play-stacked-stage-w', `${Math.round(mobileStackedStagePx * 1.5)}px`)
    } else {
      root.style.removeProperty('--play-stacked-stage-h')
      root.style.removeProperty('--play-stacked-stage-w')
    }
    if (mobileOverlayStagePx != null) {
      root.style.setProperty('--play-overlay-stage-h', `${mobileOverlayStagePx}px`)
    } else {
      root.style.removeProperty('--play-overlay-stage-h')
    }
    return () => {
      root.style.removeProperty('--play-stacked-stage-h')
      root.style.removeProperty('--play-stacked-stage-w')
      root.style.removeProperty('--play-overlay-stage-h')
    }
  }, [mobileStackedStagePx, mobileOverlayStagePx])

  useEffect(() => {
    let cancelled = false

    if (!bookId) {
      navigate(school ? '/school/books' : '/', { replace: true })
      return
    }
    const book = getLibraryBook(bookId)
    if (!book || book.comingSoon) {
      navigate(school ? '/school/books' : '/', { replace: true })
      return
    }

    setLoading(true)
    setLoadError(null)
    setPack(null)

    const load = () => {
      if (cancelled) return
      try {
        const full = loadCatalogPack(book)
        // Keep the original book & sentence IDs for illustrations, recordings
        // and dictionary colours. A review can never unlock a hidden chapter.
        const original = sheet && full.sentences.find(s => s.id === sheet.sentenceId && s.text === sheet.text)
        if (sheet && (trial || !original || full.contentVersion !== sheet.version)) {
          navigate(school ? '/school/books' : '/', { replace: true })
          return
        }
        const loaded = original ? { ...full, sentences: [original] } : trial
          ? { ...full, sentences: full.sentences.slice(0, TRIAL_SENTENCE_COUNT) }
          : full
        if (cancelled) return
        const position = trial || sheet ? 0 : readingPlace(placeOwner, loaded)
        if (!sheet) setSession(book.id, loaded)
        startTransition(() => {
          setPack(loaded)
          setSentenceIndex(position)
          setResumed(position > 0)
          setLoading(false)
        })
      } catch (e) {
        if (cancelled) return
        setLoadError(e instanceof Error ? e.message : '책을 불러오지 못했습니다.')
        setLoading(false)
      }
    }

    const tid = window.setTimeout(load, 0)
    return () => {
      cancelled = true
      window.clearTimeout(tid)
    }
  }, [bookId, trial, navigate, setSession, school, placeOwner, sheet])

  const mergePublishedBook = usePicbookTimelineStore((s) => s.mergePublishedBook)

  useEffect(() => {
    if (!bookId) return
    let cancelled = false
    void fetchPublishedBookTimelines(bookId).then((timelines) => {
      if (cancelled || !timelines) return
      mergePublishedBook(bookId, timelines)
    })
    return () => {
      cancelled = true
    }
  }, [bookId, mergePublishedBook])

  const safeSentenceIndex =
    pack && pack.sentences.length > 0
      ? Math.min(Math.max(0, sentenceIndex), pack.sentences.length - 1)
      : 0

  const sentence = pack?.sentences[safeSentenceIndex]
  const target = sentence?.text ?? ''
  useSyncExternalStore(subscribeFeed, feedVersion)
  // The target is resolved before any input, including on a cold offline start.
  const [dictionary, setDictionary] = useState<typeof import('../school/recommend')>()
  useEffect(() => {
    let active = true
    void import('../school/recommend').then(data => { if (active) setDictionary(data) }).catch(() => {})
    return () => { active = false }
  }, [])
  const line = readingLine(bookId, target, dictionary?.recommendedLine)
  const discovery = useDiscoveries()
  const { typed, draft: typingDraft, composing, complete, field, resetInput } = useTypingInput(target, length => {
    voice.onMatch(length)
    if (!sample && line && length) discovery.find(line.terms, length)
  })

  useEffect(() => {
    resetInput()
    setEpilogueShown(false)
    recordedSentenceRef.current = null
    setFocusToken((t) => t + 1)
    lastPlayLayersRef.current = []
  }, [safeSentenceIndex, sentence?.id, resetInput])

  const study = useRef<ReturnType<typeof studyPulse> | null>(null)
  const uid = activeAccount?.uid
  const reader = uid && activeChild(uid)
  useEffect(() => {
    if (sheet || trial || !uid || uid.startsWith('local:') || !pack || epilogueShown) return
    const signal = studyPulse(uid, reader ?? 'family')
    study.current = signal
    return () => {
      study.current = null
      signal.dispose()
    }
  }, [uid, reader, trial, pack, epilogueShown, sheet])
  useEffect(() => {
    if (typingDraft) study.current?.touch()
  }, [typingDraft])

  const { visualTyped, visualTypedLen } = usePlaybackTyping(target, typed, typingDraft)

  const conceptMode = pack?.panelMode === 'concept'
  const storyMode = pack?.panelMode === 'story'
  const guidedMode = conceptMode || storyMode
  const historyMode = conceptMode && catalogBook?.category === 'history'
  const pickerTitle = historyMode ? '이야기 고르기' : conceptMode ? '개념 고르기'
    : bookId === 'elementary-proverbs' ? '속담 고르기' : '문장 고르기'
  const epilogueLabel = historyMode ? '이야기 더 보기' : conceptMode ? '개념 정리'
    : storyMode ? '대화 보기' : '교훈 보기'
  const replay = usePanelReplay(sentence, complete && (guidedMode || bookId === 'elementary-proverbs'), epilogueShown)
  const voice = useWordVoice(bookId ?? '', [sentence?.id, focusToken].join(':'), target, {
    complete, paused: replay?.paused, follow: replay?.follow,
    closing: epilogueShown ? sentence?.closingLine?.trim() : undefined,
  })
  const { layers: timelineLayers, stageFx } = useTimelinePlayback(
    bookId,
    sentence,
    replay?.charIndex ?? visualTypedLen,
  )
  const chunkLayers = useChunkVisualLayers(
    visualTyped,
    bookId,
    pack?.visualDictionaryStoryId,
    sentence?.id,
  )
  const layers = useMemo(() => {
    const merged = mergePlayLayers(timelineLayers, chunkLayers)
    const hasImage = merged.some((l) => l.visible && l.imageUrl)
    if (hasImage) {
      lastPlayLayersRef.current = merged
      return merged
    }
    if (lastPlayLayersRef.current.length > 0) {
      return lastPlayLayersRef.current
    }
    return merged
  }, [timelineLayers, chunkLayers])

  const useChunkMode = bookUsesChunkVisuals(bookId, pack?.visualDictionaryStoryId)
  const playTimeline = usePicbookTimelineStore((s) =>
    bookId && sentence ? s.byBook[bookId]?.[sentence.id] : undefined,
  )
  useTimelineFrameAudio(playTimeline ?? null, visualTypedLen, Boolean(sentence && !epilogueShown))
  const lastSentence = pack ? safeSentenceIndex >= pack.sentences.length - 1 : true
  const progressPct = complete ? 100 : Math.min(99, Math.round((typed.length / (target.length || 1)) * 100))
  const typingStatsResult = useTypingStats({
    target,
    draft: typingDraft,
    composing,
    typed,
    resetKey: sentence ? `${sentence.id}:${focusToken}` : undefined,
    active: !epilogueShown && target.length > 0,
    finished: Boolean(replay),
  })
  const { submitSentence: submitTypingStats, peekResult: peekTypingResult, ...typingStats } = typingStatsResult
  const sentenceCount = pack?.sentences.length ?? 0
  const sentenceLabels = useMemo(() => pack?.sentences.map((s) => s.concept || s.text) ?? [], [pack?.sentences])

  const goToSentence = useCallback((index: number) => {
    if (index < 0 || index >= sentenceCount || index === safeSentenceIndex) return
    resetInput()
    setEpilogueShown(false)
    lastPlayLayersRef.current = []
    setResumed(false)
    setSentenceIndex(index)
  }, [safeSentenceIndex, sentenceCount, resetInput])

  const goPrevSentence = useCallback(() => goToSentence(safeSentenceIndex - 1), [goToSentence, safeSentenceIndex])
  const goNextSentence = useCallback(() => goToSentence(safeSentenceIndex + 1), [goToSentence, safeSentenceIndex])

  const swipeHandlers = useSwipeSentences({
    onPrev: goPrevSentence,
    onNext: goNextSentence,
  })

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const submitKey = e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'
      if (!submitKey || e.repeat || e.isComposing || sentencePickerOpen) return
      if (e.target instanceof Element && e.target.closest('button, a, .malbit-dialog')) return
      if (!complete) return
      e.preventDefault()
      submitTypingStats(typingDraft)

      if (review) {
        review.next()
        return
      }
      const stacked = pack?.typingStyle === 'stacked'
      if (stacked) {
        if (!epilogueShown) {
          setEpilogueShown(true)
          return
        }
        if (!lastSentence) goNextSentence()
        return
      }

      if (lastSentence) return
      goNextSentence()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [complete, lastSentence, goNextSentence, epilogueShown, pack?.typingStyle, submitTypingStats, typingDraft, sentencePickerOpen, review])

  // 문장을 끝까지 맞게 쓴 순간 기록한다(키보드·터치 어느 쪽으로 넘어가든 한 번만). 체험은 기록하지 않는다.
  useEffect(() => {
    if (!complete || trial || sample || !pack || !bookId || !sentence) return
    if (recordedSentenceRef.current === sentence.id) return
    recordedSentenceRef.current = sentence.id
    const result = peekTypingResult(typingDraft)
    if (pack.typingStyle === 'stacked' && (pack.panelMode || bookId === 'elementary-proverbs')) {
      const previous = useTypingRecordStore.getState().byUser[placeOwner] ?? []
      updateReview(placeOwner, previous, pack, safeSentenceIndex, result.missed, sheet)
    }
    // Practising a page must not advance the original book or post a second score.
    if (sheet) return
    saveReadingPlace(placeOwner, pack, safeSentenceIndex)
    addRecord({
      bookId,
      bookTitle: pack.title,
      sentence: target,
      cpm: result.cpm,
      accuracy: result.accuracy,
      chars: target.length,
    }, school || !!access.classroom)
  }, [school, access.classroom, complete, trial, pack, bookId, sentence, target, typingDraft, peekTypingResult, addRecord, placeOwner, safeSentenceIndex, sheet, sample])

  const playImmersive =
    pack?.typingStyle === 'stacked' || pack?.typingStyle === 'minimal'

  useEffect(() => {
    if (playImmersive) document.documentElement.classList.add('play-immersive')
    else document.documentElement.classList.remove('play-immersive')
  }, [playImmersive])

  useEffect(() => {
    if (!pack || !bookId) return
    return preloadPlayImages(pack, bookId, safeSentenceIndex)
  }, [pack, bookId, safeSentenceIndex])

  if (loadError) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-stone-100 px-6 text-center">
        <p className="text-sm font-medium text-red-600">{loadError}</p>
        <Link to={backToBooks} className="rounded-xl bg-amber-800 px-4 py-2 text-sm font-bold text-white">
          책장으로
        </Link>
      </div>
    )
  }

  const minimalTyping = pack?.typingStyle === 'minimal'
  const isStacked = pack?.typingStyle === 'stacked'
  const fixedPanels = isStacked && (bookId === 'elementary-proverbs' || guidedMode)
  const centerImages = Boolean(isStacked && (useChunkMode || fixedPanels))

  if (loading || !pack || !sentence) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-stone-100 text-stone-600">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-amber-700 border-t-transparent"
          aria-hidden
        />
        <p className="text-sm">책을 불러오는 중…</p>
      </div>
    )
  }

  const closingCaption =
    isStacked && epilogueShown ? sentence.closingLine?.trim() || null : null
  const schoolButton = (
    <button type="button" className="shrink-0 rounded-lg px-2 text-sm font-bold text-amber-200"
      aria-label="이 문장 비춤 사전에서 분석" onClick={() => openSchool((epilogueShown && closingCaption) || target)}>
      사전
    </button>
  )
  const lesson = closingCaption ? readingLine(bookId, closingCaption, dictionary?.recommendedLine) : undefined
  const showMobileEpilogueFullscreen =
    isStacked && !fixedPanels && epilogueShown && Boolean(closingCaption)
  const karaokeProps = fixedPanels || !epilogueShown
    ? { target, draft: typingDraft, committed: typed, line, onOpen: discovery.openMeaning, focusWord: sheet?.focus }
    : null

  const panelNavigation = (
    <>
      <SentenceNavPrevOverlay
        canPrev={safeSentenceIndex > 0}
        onPrev={goPrevSentence}
      />
      <SentenceNavNextOverlay
        canNext={safeSentenceIndex < pack.sentences.length - 1}
        onNext={goNextSentence}
      />
    </>
  )

  const activeVocab: import('../types/pack').VocabGloss[] = []

  return (
    <div
      data-review={review ? true : undefined}
      data-fixed-panels={fixedPanels || undefined}
      data-guided={guidedMode || undefined}
      data-keyboard={keyboard}
      className="play-shell flex h-[100dvh] flex-col overflow-hidden bg-stone-100 lg:min-h-full lg:h-auto lg:overflow-visible"
      {...swipeHandlers}
    >
      <header
        className={`z-20 shrink-0 border-b px-3 py-2 shadow-sm sm:px-5 sm:py-2.5 ${
          playImmersive
            ? 'play-header-minimal border-white/10'
            : 'border-stone-200 bg-white'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              to={backToBooks}
              className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-50"
            >
              ← {review ? '책장' : school ? '우리 반 책장' : trial ? '나가기' : '책장'}
            </Link>
            {trial ? (
              <a
                href={BICHUM_HOME}
                title="비춤넷 홈"
                className="shrink-0 rounded-full bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-orange-700"
              >
                비춤 동화 체험 중
              </a>
            ) : null}
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-stone-900 sm:text-lg">{review ? `${sheet?.challenge ? '별 문장 도전' : review.memory ? '기억 확인' : '복습 그림책'} · ${review.index + 1}/${review.total}` : pack.title}</h1>
              <p className="truncate text-[11px] text-stone-500 sm:text-xs">
                {review ? pack.title : `${profileName ?? '읽는 중'} · ${safeSentenceIndex + 1}/${pack.sentences.length}`}
                <span className="ml-1.5 font-mono text-stone-600 lg:hidden"> · {progressPct}%</span>
                {!fixedPanels && typingStats.keystrokes > 0 ? (
                  <span className="ml-1.5 hidden font-mono text-emerald-700 sm:inline">
                    {typingStats.cpm}타/분
                    {typingStats.accuracySubmitted ? ` · 정확도 ${typingStats.accuracy}%` : null}
                  </span>
                ) : null}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {voice.button}
            <FullscreenButton screen={screen} />
            {review ? (
              !complete && voice.preview && (
                <button type="button" className="review-listen" onMouseDown={e => e.preventDefault()} onClick={voice.preview}>
                  먼저 듣기
                </button>
              )
            ) : isStacked ? (
              <button
                type="button"
                onClick={() => setSentencePickerOpen(true)}
                className="shrink-0 rounded-lg border border-amber-300 bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-950 shadow-sm hover:bg-amber-200 sm:px-2.5 sm:text-xs"
              >
                {pickerTitle}
              </button>
            ) : null}
            {!school && profileName && <UserLogoutButton className="hidden rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-600 hover:bg-white sm:inline-flex" />}
            <div className="hidden text-right text-xs text-stone-500 md:block">
              <span className="font-mono text-stone-700">{progressPct}%</span>
              <span className="ml-1">입력</span>
              {!fixedPanels && typingStats.keystrokes > 0 ? (
                <p className="mt-0.5 font-mono text-[10px] text-emerald-700">
                  {typingStats.cpm}타/분
                  {typingStats.accuracySubmitted ? ` · 정확도 ${typingStats.accuracy}%` : null}
                </p>
              ) : null}
            </div>
          </div>
        </div>
        {fixedPanels && <div className="reading-progress" aria-hidden="true"><div style={{ width: progressPct + '%' }} /></div>}
      </header>
      {!keyboard && (review ? (
        <aside className="review-hint" role="status">
          <b>{review.index + 1} / {review.total}쪽</b>
          {complete ? '한 쪽을 완성했어요!' : review.memory ? '기억한 문장을 한 번에 써 봐요.' : sheet?.focus ? '빛나는 낱말에 집중해서 문장을 써 봐요.' : '그림을 보며 한 문장을 써 봐요.'}
        </aside>
      ) : resumed ? (
        <aside className="resume-strip">
          <span>책갈피 · {safeSentenceIndex + 1}번째 문장부터</span>
          {!typingDraft && (
            <button type="button" onClick={() => {
              clearReadingPlace(placeOwner, pack)
              goToSentence(0)
            }}>처음부터 쓰기</button>
          )}
        </aside>
      ) : <FullscreenGuide screen={screen} />)}

      {showMobileEpilogueFullscreen ? (
        <div
          className="fixed inset-0 z-50 flex min-h-0 flex-col bg-black lg:hidden"
          style={{
            paddingTop: 'env(safe-area-inset-top)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-1">
            <div className="relative aspect-[3/2] w-full max-h-full max-w-[min(100vw,calc((100dvh-14rem)*1.5))]">
              <VisualStage
                layers={layers}
                centerImages={centerImages}
                embedded
                epilogueFullscreen
                {...stageFx}
              />
            </div>
          </div>
          <div className="play-epilogue-footer flex shrink-0 flex-col gap-4 border-t border-white/10 bg-black/95 px-4 py-4">
            {closingCaption ? (
              <p className="max-h-[28vh] shrink overflow-y-auto text-center text-[clamp(1rem,4.2vw,1.25rem)] font-bold leading-relaxed text-amber-50">
                {closingCaption}
              </p>
            ) : null}
            {lastSentence ? (
              <ExitLink
                exit={exit}
                className="flex w-full items-center justify-center rounded-2xl bg-stone-700 py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98]"
              />
            ) : (
              <button
                type="button"
                className="w-full rounded-2xl bg-amber-700 py-3.5 text-base font-bold text-white shadow-lg active:scale-[0.98] hover:bg-amber-800"
                onClick={goNextSentence}
              >
                다음 문장으로 →
              </button>
            )}
          </div>
        </div>
      ) : null}

      <div
        className={`z-20 hidden shrink-0 border-b border-stone-200 bg-stone-50 px-5 py-2 lg:block${playImmersive ? ' lg:hidden' : ''}`}
      >
        <div className="mx-auto max-w-6xl">
          <SentenceNavBar
            total={pack.sentences.length}
            current={safeSentenceIndex}
            onSelect={goToSentence}
            onPrev={goPrevSentence}
            onNext={goNextSentence}
            canPrev={safeSentenceIndex > 0}
            canNext={safeSentenceIndex < pack.sentences.length - 1}
            dotsOnly={isStacked}
            sentenceLabels={sentenceLabels}
          />
        </div>
      </div>

      {/* 모바일: 연출 영역 고정 (stacked 제외) */}
      {!isStacked ? (
        <div
          className="play-stage-mobile play-stage-overlay relative z-10 shrink-0 overflow-hidden bg-stone-900 lg:hidden"
        >
          <VisualStage layers={layers} embedded karaoke={karaokeProps} {...stageFx} />
          <SentenceNavPrevOverlay
            canPrev={safeSentenceIndex > 0}
            onPrev={goPrevSentence}
          />
          <SentenceNavNextOverlay
            canNext={safeSentenceIndex < pack.sentences.length - 1}
            onNext={goNextSentence}
          />
        </div>
      ) : null}

      {isStacked ? (
        <main
          className={`play-immersive-main mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-hidden px-1 py-0 sm:px-2 lg:flex-row lg:items-stretch lg:gap-2 lg:px-3${showMobileEpilogueFullscreen ? ' max-lg:hidden' : ''}`}
        >
          <SentenceNavPrevDesktop
            canPrev={safeSentenceIndex > 0}
            onPrev={goPrevSentence}
          />
          <div className="play-canvas-shell relative flex min-h-0 min-w-0 flex-1 flex-col">
            <div
              className={`play-stage-mobile play-stage-stacked relative z-10 min-h-0 w-full flex-1 overflow-hidden lg:rounded-lg ${
                centerImages ? 'bg-white' : 'bg-stone-900'
              }`}
            >
              <div className={fixedPanels ? 'panel-art' : 'contents'}>
                <VisualStage
                  layers={layers}
                  karaoke={fixedPanels ? null : karaokeProps}
                  vocabGlosses={activeVocab}
                  centerImages={centerImages}
                  compact
                  large
                  holdBackdrop
                  {...stageFx}
                />
                {discovery.notice && <DiscoveryNotice {...discovery.notice} />}
                {!fixedPanels && panelNavigation}
              </div>
              {fixedPanels && karaokeProps ? (
                <PlayTargetSentence {...karaokeProps} variant="stage" />
              ) : null}
              {epilogueShown && !fixedPanels ? (
                <div
                  className="play-epilogue-bar absolute inset-x-0 bottom-0 z-[82] flex max-h-[46%] flex-col gap-3 bg-gradient-to-t from-black/95 via-black/88 to-transparent px-3 pb-3 pt-12 sm:gap-4 sm:px-4"
                  style={{
                    paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
                  }}
                >
                  {closingCaption ? (
                    <p className="min-h-0 shrink overflow-y-auto text-center text-[clamp(0.95rem,3.5vw,1.2rem)] font-bold leading-relaxed text-amber-50">
                      {closingCaption}
                    </p>
                  ) : null}
                  <div className="mt-auto flex shrink-0 justify-center pb-0.5">
                    <PlayActions
                      complete={complete}
                      lastSentence={lastSentence}
                      exit={exit}
                      progressPct={progressPct}
                      onNext={goNextSentence}
                      epilogueShown
                      minimal
                      onDarkStage
                    />
                  </div>
                </div>
              ) : (
                <div
                  data-complete={complete || undefined}
                  className="play-typing-overlay absolute inset-x-0 bottom-0 z-[80] px-2 pt-8 sm:px-4"
                  style={fixedPanels ? undefined : { paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
                >
                  {fixedPanels ? (
                    <>
                      {panelNavigation}
                      <div className="writing-tools">
                        <span className="writing-caption">
                          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                            <path d="M4 16 16 4a3 3 0 0 1 4 4L8 20l-6 2zM14 6l4 4M4 16l4 4" />
                          </svg>
                          {epilogueShown ? epilogueLabel : '따라 쓰기'}
                        </span>
                        <TypingStatsBar stats={typingStats} variant="dark" />
                        {schoolButton}
                        <button
                          type="button"
                          onClick={discovery.toggleSound}
                          aria-label={discovery.muted ? '발견 소리 켜기' : '발견 소리 끄기'}
                          title={discovery.muted ? '발견 소리 켜기' : '발견 소리 끄기'}
                        >
                          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <path d="M3 9h4l5-4v14l-5-4H3z" />
                            <path d={discovery.muted ? 'M16 10l5 5m0-5-5 5' : 'M16 8q4 4 0 8m3-11q7 7 0 14'} />
                          </svg>
                          <span className="hidden sm:inline">{discovery.muted ? '소리 꺼짐' : '발견 소리'}</span>
                        </button>
                      </div>
                    </>
                  ) : <div className="mb-1.5 flex items-center justify-center gap-2">
                    <TypingStatsBar stats={typingStats} variant="dark" />{schoolButton}
                  </div>}
                  {epilogueShown ? (
                    <p className="panel-lesson" role="status">
                      {lesson && closingCaption ? (
                        <MalbitText onOpen={discovery.openMeaning} line={lesson} key={closingCaption}>
                          {closingCaption.split('').map((ch, i) => <span key={i} {...starAt(lesson, i)} style={ink(lesson.marks.get(i))}>{ch}</span>)}
                        </MalbitText>
                      ) : closingCaption}
                    </p>
                  ) : (
                    <TypingInline
                      line={line}
                      key={sentence.id}
                      target={target}
                      composing={composing}
                      field={field}
                      karaokeOnly
                      immersive
                      focusToken={focusToken}
                    />
                  )}
                  <div className="play-typing-actions mt-0.5 flex items-center justify-center gap-2">
                    {voice.listen}
                    {replay && (
                      <button
                        type="button"
                        className="mt-1 flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-100/40 px-3 text-sm font-semibold text-amber-100 hover:bg-white/10"
                        aria-label={replay.paused ? '그림 반복 이어보기' : '그림 반복 일시정지'}
                        title={replay.paused ? '그림 반복 이어보기' : '그림 반복 일시정지'}
                        onClick={replay.toggle}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 fill-current">
                          <path d={replay.paused ? 'M4 2L18 10L4 18Z' : 'M3 2H8V18H3ZM12 2H17V18H12Z'} />
                        </svg>
                        <span className="hidden sm:inline">{replay.paused ? '이어보기' : '일시정지'}</span>
                      </button>
                    )}
                    {review ? (
                      complete && (
                        <button type="button" onClick={review.next} className="review-next rounded-xl bg-amber-800 font-bold">
                          {review.index + 1 === review.total ? '완성하기' : '다음 쪽 →'}
                        </button>
                      )
                    ) : (
                      <PlayActions
                        complete={complete}
                        lastSentence={lastSentence}
                        exit={exit}
                        progressPct={progressPct}
                        onNext={goNextSentence}
                        epilogueLabel={epilogueLabel}
                        onShowEpilogue={() => {
                          submitTypingStats(typingDraft)
                          setEpilogueShown(true)
                        }}
                        epilogueShown={epilogueShown}
                        minimal
                        onDarkStage
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          <SentenceNavNextDesktop
            canNext={safeSentenceIndex < pack.sentences.length - 1}
            onNext={goNextSentence}
          />
        </main>
      ) : (
      <main className="mx-auto flex w-full min-h-0 max-w-6xl flex-1 flex-col overflow-hidden lg:flex-1 lg:flex-row lg:gap-4 lg:overflow-visible lg:p-4">
        {/* 데스크톱 연출 */}
        <section className="hidden min-h-0 flex-1 flex-col lg:flex lg:min-w-0 lg:flex-[1.15]">
          {!minimalTyping ? (
            <div className="mb-1.5 px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">연출</h2>
            </div>
          ) : null}
          <div className="relative flex min-h-[min(50vh,420px)] flex-1 items-center overflow-hidden rounded-lg bg-stone-900">
            <VisualStage layers={layers} karaoke={karaokeProps} {...stageFx} />
            <SentenceNavPrevOverlay
              canPrev={safeSentenceIndex > 0}
              onPrev={goPrevSentence}
            />
            <SentenceNavNextOverlay
              canNext={safeSentenceIndex < pack.sentences.length - 1}
              onNext={goNextSentence}
            />
          </div>
        </section>

        {/* 타이핑 — 모바일: 겹침 입력 / 데스크톱: 분리 */}
        <section
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain lg:w-[min(100%,380px)] lg:max-w-md lg:overflow-visible"
          style={{
            paddingBottom: keyboardInset > 0 ? `${keyboardInset + 8}px` : undefined,
          }}
        >
          {/* 모바일 */}
          <div className="flex min-h-0 flex-1 flex-col p-3 lg:hidden">
            <OverlayTypingPanel
              target={target}
              typed={typed}
              field={field}
              minimal={minimalTyping}
              typingStats={typingStats}
            />
            <PlayActions
              complete={complete}
              lastSentence={lastSentence}
              exit={exit}
              progressPct={progressPct}
              onNext={goNextSentence}
              minimal={minimalTyping}
            />
          </div>

          {/* 데스크톱 */}
          <div className="hidden flex-col lg:flex">
            {!minimalTyping ? (
              <div className="mb-1.5 px-0.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">따라 쓰기</h2>
              </div>
            ) : null}
            <div className="flex flex-1 flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              {!minimalTyping ? (
                <p className="mb-3 rounded-xl bg-stone-50 px-3 py-2.5 text-lg leading-relaxed text-stone-800">
                  {target}
                </p>
              ) : null}
              <TypingPanel
                target={target}
                typed={typed}
                field={field}
                minimal={minimalTyping}
                typingStats={typingStats}
              />
              <PlayActions
                complete={complete}
                lastSentence={lastSentence}
                exit={exit}
                progressPct={progressPct}
                onNext={goNextSentence}
                minimal={minimalTyping}
              />
            </div>
          </div>
        </section>
      </main>
      )}

      {/* 모바일: 문장 넘김 — 하단 고정 */}
      <footer
        className={`z-30 shrink-0 border-t border-stone-200 bg-stone-50 px-3 py-1.5 pb-[max(0.35rem,env(safe-area-inset-bottom))] ${playImmersive ? 'hidden' : 'lg:hidden'}`}
      >
        <SentenceNavBar
          total={pack.sentences.length}
          current={safeSentenceIndex}
          onSelect={goToSentence}
          onPrev={goPrevSentence}
          onNext={goNextSentence}
          canPrev={safeSentenceIndex > 0}
          canNext={safeSentenceIndex < pack.sentences.length - 1}
          dotsOnly={isStacked}
          sentenceLabels={sentenceLabels}
        />
        {!minimalTyping && !isStacked ? (
          <p className="mt-1.5 text-center text-[10px] text-stone-500">
            좌우 스와이프 · 완료 후 Enter
          </p>
        ) : isStacked ? (
          <p className="mt-1 text-center text-[10px] text-stone-500">
            양옆 버튼·스와이프 · Enter 완료→{epilogueLabel}
          </p>
        ) : null}
      </footer>
      <SentencePickerModal
        open={sentencePickerOpen}
        title={pickerTitle}
        hint={historyMode ? '읽고 싶은 이야기를 골라요' : conceptMode ? '공부할 개념을 선택하세요' : undefined}
        total={pack.sentences.length}
        current={safeSentenceIndex}
        labels={sentenceLabels}
        onSelect={goToSentence}
        onClose={() => setSentencePickerOpen(false)}
      />
    </div>
  )
}
