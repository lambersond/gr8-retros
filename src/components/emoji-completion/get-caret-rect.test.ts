import { getCaretRect } from './get-caret-rect'

describe('getCaretRect', () => {
  it('measures with the type of the field', () => {
    const field = document.createElement('textarea')
    field.style.fontSize = '14px'
    field.style.lineHeight = '18px'
    document.body.append(field)
    const append = jest.spyOn(document.body, 'append')

    getCaretRect(field, 0)

    expect(append.mock.calls[0][0]).toHaveStyle({
      fontSize: '14px',
      lineHeight: '18px',
    })
  })
})
