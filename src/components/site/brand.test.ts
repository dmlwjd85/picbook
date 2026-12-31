import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import number from '../../../hosting/number/index.html?raw'
import dictionary from '../../school/offline/template.html?raw'
import board from '../../lesson/board.html?raw'
import SchoolFrame from '../SchoolFrame'
import { BichumHome } from './BichumHome'

// 왼쪽 위 비춤은 어느 서비스에서 눌러도 비춤넷 첫 화면으로 간다.
const firstLink = (html: string) => /<a\s[^>]*href="([^"]*)"/.exec(html)?.[1]

it('왼쪽 위 비춤은 언제나 비춤넷으로 간다', () => {
  const page = (view: ReturnType<typeof h>) => renderToStaticMarkup(h(MemoryRouter, null, view))
  for (const html of [
    page(h(BichumHome)),
    page(h(BichumHome, { trial: true })),
    page(h(SchoolFrame, { restoring: true, children: null })),
    number,
    dictionary,
    board,
  ])
    expect(firstLink(html)).toBe('https://bichum.net/')
})
