import { readableOn } from './readable-on'

describe('readableOn', () => {
  it.each([
    ['#ede9fe', '#000000'],
    ['#ffff00', '#000000'],
    ['#2e1065', '#ffffff'],
    ['#0000ff', '#ffffff'],
    ['#22c55e', '#000000'],
    ['#3b82f6', '#000000'],
  ])('is readable on %s', (background, text) => {
    expect(readableOn(background)).toBe(text)
  })
})
