import { useEffect, useRef, useState } from 'react'
import friends from '../assets/together/stargazers.webp'
import bandi from '../assets/together/bandi.mp3'
import bomi from '../assets/together/bomi.mp3'
import './StoryFriends.css'

// Use the same 1860 × 846 coordinates as the star, book and stream.
// Separate clipping lets Bandi float without lifting Bomi off the rock.
export function StoryFriends() {
  return (
    <g className="tg-pair">
      <defs>
        <clipPath id="tg-reader-clip"><rect x="618" y="0" width="918" height="1024"/></clipPath>
        <clipPath id="tg-companion-clip"><rect x="0" y="0" width="618" height="1024"/></clipPath>
        <radialGradient id="tg-ground">
          <stop stopColor="#090819" stopOpacity=".94"/>
          <stop offset=".55" stopColor="#120d20" stopOpacity=".74"/>
          <stop offset="1" stopColor="#14101d" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="tg-firefly">
          <stop stopColor="#fffcdf"/>
          <stop offset=".16" stopColor="#ffdf80" stopOpacity=".85"/>
          <stop offset="1" stopColor="#fc773b" stopOpacity="0"/>
        </radialGradient>
        <radialGradient id="tg-reflection">
          <stop stopColor="#fff1ab" stopOpacity=".3"/>
          <stop offset=".5" stopColor="#ffac36" stopOpacity=".12"/>
          <stop offset="1" stopColor="#ffac36" stopOpacity="0"/>
        </radialGradient>
        <path id="tg-glint" d="M0-18Q1-1 13 0Q1 1 0 18Q-1 1-13 0Q-1-1 0-18Z"/>
        <image id="tg-friends" href={friends} width="1536" height="1024"/>
      </defs>
      <ellipse cx="707" cy="696" rx="181" ry="45" fill="url(#tg-ground)"/>
      <ellipse cx="690" cy="695" rx="126" ry="19" fill="url(#tg-ground)"/>
      <ellipse cx="712" cy="474" rx="231" ry="247" fill="url(#tg-reflection)"/>
      <g className="tg-robot">
        <g transform="translate(360 284) scale(.302)">
          <use href="#tg-friends" clipPath="url(#tg-companion-clip)"/>
        </g>
        <g transform="translate(535 371)">
          <circle r="38" fill="url(#tg-firefly)" opacity=".46"/>
          <use href="#tg-glint" fill="#ffffe7" className="tg-glass-glint"/>
        </g>
      </g>
      <g transform="translate(326 319) scale(.376)">
        <use href="#tg-friends" clipPath="url(#tg-reader-clip)"/>
      </g>
      <g transform="translate(882 409)">
        <g className="tg-finger-glint">
          <circle r="46" fill="url(#tg-firefly)" opacity=".84"/>
          <use href="#tg-glint" fill="#fffee5"/>
        </g>
      </g>
      <g fill="#ffecaa">
        <circle cx="898" cy="398" r="2.9"/><circle cx="906" cy="381" r="2.2"/>
        <circle cx="926" cy="369" r="3.5"/><circle cx="913" cy="358" r="2.5"/>
        <circle cx="550" cy="351" r="2.3"/><circle cx="545" cy="330" r="3.4"/>
        <circle cx="570" cy="323" r="2.3"/>
        <circle cx="536" cy="291" r="2"/><circle cx="578" cy="305" r="2.4"/>
      </g>
    </g>
  )
}

const friendsByName = [
  { id: 'bandi', name: '반디', title: '돋보기 로봇', greeting: '난 반디야!', voice: bandi },
  { id: 'bomi', name: '봄이', title: '별 머리핀을 꽂은 아이', greeting: '안녕! 난 봄이야!', voice: bomi },
]

export function MeetFriends() {
  const audio = useRef<HTMLAudioElement>(null)
  const [active, setActive] = useState<{ id: string; spoken: boolean } | null>(null)

  useEffect(() => {
    const player = audio.current
    function stopForFilm(event: Event) {
      if (event.target instanceof HTMLVideoElement) {
        player?.pause()
        setActive(null)
      }
    }
    document.addEventListener('play', stopForFilm, true)
    return () => {
      player?.pause()
      document.removeEventListener('play', stopForFilm, true)
    }
  }, [])

  useEffect(() => {
    if (!active) return
    const timer = window.setTimeout(() => setActive(null), 3500)
    return () => window.clearTimeout(timer)
  }, [active])

  function greet(id: string, voice: string) {
    setActive({ id, spoken: true })
    const player = audio.current
    if (!player) return
    // Share one player and start inside the tap gesture, including on iOS.
    player.pause()
    if (player.getAttribute('src') !== voice || player.error) player.src = voice
    else player.currentTime = 0
    // The speech bubble works offline or when the browser has blocked playback.
    void player.play().catch(() => {})
  }

  return (
    <>
      <audio ref={audio} preload="none" hidden />
      {friendsByName.map(({ id, name, title, greeting, voice }) => (
        <button
          type="button"
          key={id}
          className={'tg-friend tg-' + id}
          aria-label={title + ' ' + name + '의 인사 듣기'}
          aria-expanded={active?.id === id}
          aria-controls={'tg-hello-' + id}
          onPointerEnter={e => {
            if (e.pointerType === 'mouse' && audio.current?.paused) setActive({ id, spoken: false })
          }}
          onPointerLeave={() => { if (!active?.spoken) setActive(null) }}
          onClick={() => greet(id, voice)}
          onBlur={() => {
            audio.current?.pause()
            setActive(null)
          }}
          onKeyDown={e => {
            if (e.key === 'Escape') {
              audio.current?.pause()
              setActive(null)
            }
          }}
        >
          <span id={'tg-hello-' + id} role="status">
            {active?.id === id && (
              <span className="tg-hello">
                <svg aria-hidden="true" viewBox="0 0 20 20">
                  <path fill="currentColor" d="M2 7h3l5-4v14l-5-4H2z" />
                  <path fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
                    d="M13 7q3 3 0 6m2.7-8.7q5.3 5.7 0 11.4" />
                </svg>
                {greeting}
              </span>
            )}
          </span>
        </button>
      ))}
    </>
  )
}
