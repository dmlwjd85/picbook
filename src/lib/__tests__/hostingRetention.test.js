import { describe, expect, it } from 'vitest'
import { oldReleases } from '../../../scripts/hosting-usage.mjs'

const name = (id) => 'projects/p/sites/s/versions/' + id
const version = (id, status = 'FINALIZED') => ({ name: name(id), status })
const release = (id, hour) => ({ version: { name: name(id) }, releaseTime: `2026-12-27T${hour}:00:00.123Z` })
const channel = (id, active) => ({
  name: 'projects/p/sites/s/channels/' + id,
  ...(active && { release: { version: { name: name(active) } } }),
})
const five = {
  channels: [channel('live', 'e'), channel('pr-1', 'x'), channel('pr-2')],
  releases: {
    // 서버가 순서를 바꿔 보내도 시각으로 가린다.
    live: [release('b', '02'), release('e', '05'), release('a', '01'), release('d', '04'), release('c', '03')],
    'pr-1': [release('x', '06'), release('w', '01')],
    'pr-2': [],
  },
  versions: ['a', 'b', 'c', 'd', 'e', 'w', 'x', 'unreleased'].map((id) => version(id)),
}

describe('예전 운영 배포본 정리', () => {
  it('운영에 최근 올린 3개만 남긴다', () => expect(oldReleases(five)).toEqual(['b', 'a']))
  it('3개 이하이면 지우지 않는다', () =>
    expect(oldReleases({ ...five, releases: { live: five.releases.live.slice(1, 4) } })).toEqual([]))
  it('예전 것으로 되돌려 쓰는 중이면 그것을 남긴다', () => {
    const back = { ...five, channels: [channel('live', 'a')] }
    expect(oldReleases(back)).toEqual(['b'])
    const again = { ...back, releases: { live: [...five.releases.live, release('a', '07')] } }
    expect(oldReleases(again)).toEqual(['c', 'b'])
  })
  it('미리보기가 만들었거나 쓰는 배포본은 건드리지 않는다', () => {
    const shared = { ...five.releases, 'pr-1': [release('a', '01')] }
    expect(oldReleases({ ...five, releases: shared })).toEqual(['b'])
    expect(oldReleases({ ...five, channels: [channel('live', 'e'), channel('pr-1', 'b')] })).toEqual(['a'])
  })
  it('이미 지운 것은 세지 않아 언제나 쓸 수 있는 3개가 남는다', () => {
    const versions = five.versions.map((v) => (v.name === name('d') ? version('d', 'DELETED') : v))
    expect(oldReleases({ ...five, versions })).toEqual(['a'])
  })
  it('운영 중인 배포본을 확인하지 못하면 멈춘다', () => {
    expect(() => oldReleases({ ...five, channels: [channel('pr-1', 'x')] })).toThrow()
    expect(() => oldReleases({ ...five, versions: [version('a'), version('b')] })).toThrow()
    expect(() => oldReleases(five, 1)).toThrow()
  })
})
