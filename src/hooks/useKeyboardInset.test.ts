import { expect, it } from 'vitest'
import { measureTypingViewport } from './useKeyboardInset'

const phone = { width: 390, height: 844, visibleHeight: 844, offsetTop: 0, editing: true }

it('keeps portrait layout when the keyboard leaves a wide strip on a tall phone', () => {
  const view = { ...phone, visibleHeight: 338, offsetTop: 122 }
  expect(measureTypingViewport(view, phone.height)).toEqual({
    keyboard: 'portrait', height: 338, offsetTop: 122, inset: 506,
  })
})

it('uses the window before focus when both viewports shrink', () => {
  const resized = { ...phone, height: 320, visibleHeight: 320 }
  expect(measureTypingViewport(resized, phone.height).keyboard).toBe('portrait')
  expect(measureTypingViewport(phone, phone.height).keyboard).toBeUndefined()
})

it('splits a rotated screen without subtracting the keyboard height twice', () => {
  const landscape = { ...phone, width: 844, height: 390, keyboardTop: 190 }
  for (const visibleHeight of [390, 190]) {
    expect(measureTypingViewport({ ...landscape, visibleHeight }, 390)).toEqual({
      keyboard: 'landscape', height: 190, offsetTop: 0, inset: 200,
    })
  }
})

it('ignores hardware keyboard focus, small address bar changes and unrelated resizes', () => {
  expect(measureTypingViewport(phone, phone.height).keyboard).toBeUndefined()
  expect(measureTypingViewport({ ...phone, visibleHeight: 776 }, phone.height).keyboard).toBeUndefined()
  expect(measureTypingViewport({ ...phone, editing: false, visibleHeight: 360 }, phone.height).keyboard).toBeUndefined()
})
