/**
 * A link in a bubble opens through a sheet that names its host and says why there is no preview (R10). From a room the
 * reason is the room's promise in the app's own words: people there go by a nickname (SCRUM-1577), never "anonymous".
 */
import { linkSheet } from '../lib/chatSheets'

describe('linkSheet', () => {
  it('from a room: names the host and says the site would see your address from a room where you go by a nickname', () => {
    const sheet = linkSheet('https://example.com/menu', 'room')
    expect(sheet).toMatchObject({ title: 'Open example.com?' })
    expect(sheet).toMatchObject({
      message: 'This link leaves Blend’n and opens in your browser. Blend’n never fetches a preview: the site would see your address from a room where you go by a nickname.',
    })
  })

  it('from a DM: no room to name', () => {
    expect(linkSheet('https://example.com/menu', 'dm')).toMatchObject({
      message: 'This link leaves Blend’n and opens in your browser. Blend’n never fetches a preview, so nobody learns your address from it.',
    })
  })
})
