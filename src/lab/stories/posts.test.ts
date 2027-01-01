import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { articlePlainText, essayPlainText, parseEssay } from './parse'
import { boardPath, currentPostSlug, postBySlug, postPath, posts, storyAssetPath } from './posts'

const essay = readFileSync(new URL('./essay.md', import.meta.url), 'utf8')
const first = posts[0]

describe('비춤 연구소 게시판', () => {
  it('첫 글은 커밋된 에세이를 한 글자도 바꾸지 않고 싣는다', () => {
    expect(first.title).toBe('글자는 다 읽었는데, 왜 무슨 뜻인지 모를까요?')
    expect(first.subtitle).toBe('비춤 사전이 세상에 나오게 된 이야기')
    expect(first.date).toBe('2026.12.25')
    expect(first.category).toBe('비춤 연구소')
    expect(first.thumbnail).toBe('illus_01_classroom_pause.jpg')
    expect(articlePlainText(first.title, first.subtitle, first.blocks)).toBe(essayPlainText(essay))
    expect(essayPlainText(essay)).toContain('송경화·강범모, 2006 (https://koreascience.kr/article/JAKO200606142019878.pdf#page=13)')
    expect(essayPlainText(essay)).toContain(
      '국립국어원의 《현대 국어 사용 빈도 조사 2》(2005) (https://www.korean.go.kr/front/reportData/reportDataView.do?mn_id=207&report_seq=1)',
    )
  })

  it('첫 글에 아홉 장의 그림을 이야기 순서대로 넣는다', () => {
    const figures = first.blocks.filter((block) => block.type === 'figure')
    expect(figures.map((figure) => figure.file)).toEqual([
      'illus_01_classroom_pause.jpg',
      'illus_02_dictionary_maze.jpg',
      'illus_03_water_connected.jpg',
      'cap_01_reservoir_engine.png',
      'illus_04_prism_ten_lights.jpg',
      'cap_02_ten_colors_su.png',
      'illus_05_rainbow_to_gold.jpg',
      'cap_03_bichum_home.png',
      'illus_06_reading_journey.jpg',
    ])
    expect(figures[3].caption).toBe(
      '비춤 사전에서 "저수지의 수문을 열었습니다. 잠시 후 하류의 수위가 높아졌습니다."를 분석한 실제 화면',
    )
    expect(figures[5].caption).toBe("비춤 십색 체계 — 같은 글자 '수'의 열 가지 뜻을 빈도순 빛깔로 구분한 화면")
    expect(figures[7].caption).toBe('비춤 어휘와 비춤 픽쳐북을 한곳에서 만나는 비춤 연구소(bichum.net)')
    expect(first.blocks[0]).toMatchObject({ type: 'figure', file: 'illus_01_classroom_pause.jpg' })
    expect(first.blocks.at(-1)).toMatchObject({ type: 'figure', file: 'illus_06_reading_journey.jpg' })
  })

  it('그림은 해당 문장 바로 뒤에 온다', () => {
    const after = (text: string) => {
      const index = first.blocks.findIndex((block) => block.type !== 'figure' && block.text === text)
      expect(index).toBeGreaterThan(-1)
      return first.blocks[index + 1]
    }
    expect(after('천만에요. 저도 사전 찾아봅니다.')).toMatchObject({ file: 'illus_02_dictionary_maze.jpg' })
    expect(
      after(
        '그리고 앞서 읽었던 문장에서처럼 저수지와 수문, 하류와 수위가 무엇인지 알게 되면 수문을 열었다는 순간, 그 그림들이 살아 움직이기 시작합니다.',
      ),
    ).toMatchObject({
      file: 'illus_03_water_connected.jpg',
    })
    expect(
      after(
        '저는 이렇게 머릿속에 그려진 그림들이 살아 움직이고, 또 다른 생각과 궁금증으로 이어지게 하는 동력이 바로 낱말 하나하나가 품고 있는 진짜 의미라고 생각합니다.',
      ),
    ).toMatchObject({ file: 'cap_01_reservoir_engine.png' })
    expect(after('세상에, 아이가 스스로 낱말의 뜻을 궁금해하다니요.')).toMatchObject({ file: 'illus_05_rainbow_to_gold.jpg' })
    expect(after('그리고 이곳, 비춤넷을 열었습니다.')).toMatchObject({ file: 'cap_03_bichum_home.png' })
    expect(after('비춤 연구소, 쨈 쌤입니다.')).toMatchObject({ file: 'illus_06_reading_journey.jpg' })
  })

  it('게시판 주소와 그림 경로를 호스팅과 Pages에서 구분한다', () => {
    expect(postBySlug('read-but-not-understand')?.slug).toBe(first.slug)
    expect(boardPath('/stories/', '/picbook/')).toBe('/stories/')
    expect(postPath(first.slug, '/stories/', '/picbook/')).toBe('/stories/read-but-not-understand/')
    expect(storyAssetPath(first.thumbnail, '/stories/', '/picbook/')).toBe('/lab/bichum-story/illus_01_classroom_pause.jpg')
    expect(boardPath('/picbook/stories.html', '/picbook/')).toBe('/picbook/stories.html')
    expect(storyAssetPath(first.thumbnail, '/picbook/stories.html', '/picbook/')).toBe(
      '/picbook/lab/bichum-story/illus_01_classroom_pause.jpg',
    )
    expect(currentPostSlug('/stories/read-but-not-understand/', '')).toBe(first.slug)
    expect(currentPostSlug('/picbook/stories.html', '?post=read-but-not-understand')).toBe(first.slug)
  })

  it('에세이 파서는 제목, 부제, 소제목, 문단을 그대로 읽는다', () => {
    const parsed = parseEssay(essay)
    expect(parsed.blocks.some((block) => block.type === 'h2' && block.text === '한글은 참 대단한 문자입니다')).toBe(true)
    expect(parsed.blocks.filter((block) => block.type === 'p').length).toBeGreaterThan(80)
  })
})
