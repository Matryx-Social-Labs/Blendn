import { readFileSync } from 'fs'
import { join } from 'path'

/**
 * Where the crew rules meet screens too big to render here (the room chat,
 * the Room, the Banter). Each check names the defect it stops.
 */
const src = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8')

describe('crew and Blend rooms in the chat screen', () => {
  const chat = src('components/chat/RoomChat.tsx')

  it('reads a closed crew or Blend room before the "not in this room" branch', () => {
    // A Blend answers 403 to somebody it took out; read as FORBIDDEN first (the
    // room refusals, `roomRefusalState`), that drew "You're not in this room —
    // Rejoin", a door that refuses for ever.
    // On load the kind may be the one the refusal itself names (a bare link to a closed room, rc8 #6): `kind`.
    const closed = chat.indexOf('roomClosedLine(kind, result.errorCode)')
    expect(chat).toContain('const kind = roomKind ?? toldKind')
    // …and not for somebody who left on their own: they can rejoin a Blend.
    expect(chat).toContain('kind && !left ? roomClosedLine(kind, result.errorCode)')
    const forbidden = chat.indexOf('roomRefusalState(result.errorCode, result.reasonCode)')
    expect(closed).toBeGreaterThan(-1)
    expect(forbidden).toBeGreaterThan(-1)
    expect(closed).toBeLessThan(forbidden)
  })

  it('a send refused because the room closed closes the room on screen', () => {
    // On load, on a send, on a refused rejoin (H2), and on a send refused as a removal: a crew's room has no organiser (10-8).
    expect(chat.match(/roomClosedLine\((roomKind|kind), result\.errorCode\)/g)).toHaveLength(4)
    // Served: the closed line clears (M10).
    expect(chat).toContain('setClosedLine(null)')
    // Opened without a kind (an older push, a deep link): found in `rooms` (H2).
    expect(chat).toContain('roomKindParam(params.kind) ?? roomInfo.kind')
    expect(chat).toContain("closedLine !== null\n      ? { kind: 'closed', line: closedLine }")
    expect(src('components/chat/RoomFeed.tsx')).toContain("case 'closed':")
    // Opened from a push there may be nothing to go back to: then the Banter.
    expect(chat).toContain("router.canGoBack() ? router.back() : router.replace('/(tabs)/chat')")
  })
})

describe('a crew card is counts, never people', () => {
  it('draws nothing of a person: no pseudonym, photo or member', () => {
    // The Room's crew cards are P4's CrewCard (Flow 10 · 10.7), fed only a crew's own fields.
    const room = src('components/blendn/RoomCrews.tsx')
    const card = room.slice(room.indexOf('export function RoomCrewCard'), room.indexOf('/** Under the cards'))
    expect(card.length).toBeGreaterThan(100)
    expect(card).not.toMatch(/pseudonym|photo|people|members|<Face/)
  })
})

describe('the surfaces are wired', () => {
  it('the Banter lists open Blends under Live now', () => {
    const banter = src('app/(tabs)/chat.tsx')
    expect(banter).toContain('blendRooms.map((r) =>')
    expect(src('lib/useBanterInbox.ts')).toContain('crewRoomsFrom(result.data)')
    expect(banter).toContain("r.kind === 'crew'")
  })

  it('the Room has a Crews view, reached by its row (R2-D1; audit A-1: no second tab row)', () => {
    const screen = src('components/blendn/BlendnScreen.tsx')
    expect(screen).toContain('<CrewsHead')
    expect(screen).toContain('crewCards={crewCards(crews)}')
    // The row counts every crew here, as the Crews view's head does, never the pages read so far (44 here said "30 crews here").
    expect(screen).toContain("crewsHere={showSegments && crews.state.status === 'ready' ? crews.state.data.total : null}")
    const room = src('components/blendn/RoomView.tsx')
    // One row in and out of the crews, in the friends row's shape; never a second People | Crews switch.
    expect(room).toContain('<RoomCrewsRow')
    expect(room).not.toContain('SegmentedControl')
    // M12: the cards are rows of the Room's own list, not a mapped column.
    expect(room).toContain('data={crewsView ? props.crewCards : people}')
  })
})

describe('a blocked crew’s wave never reaches the crew chat (task 17 b1, task 36)', () => {
  const chat = require('fs').readFileSync(require('path').join(__dirname, '../components/chat/RoomChat.tsx'), 'utf8') as string
  it('the feed is filtered by blocks made since the read, whatever the link says the room is; a live line is whole, so the history is not re-read', () => {
    expect(chat).toContain('withoutBlockedCrews(messages.filter((m) => !blocked.has(m.sender_id)), blockedCrews)')
    expect(chat).toContain('const blockedCrews = useCrewsBlockedNow()')
    expect(chat).not.toContain('isCrewWavedLine')
  })
  it('every block and unblock of a crew is told to an open chat', () => {
    expect(src('lib/crewSafety.ts')).toMatch(/noteCrewBlocked\(crew\.crewId\)\s*\n\s*onBlocked\(\)/)
    expect(src('components/settings/BlockedCrews.tsx')).toContain('noteCrewUnblocked(crew.crewId)')
  })
})

describe('Share a crew link (S7 b2)', () => {
  it('the row sits on the card’s own surface, which shows on the solid #171515 sheet (D-075): no sheet-only plate', () => {
    expect(src('components/crews/InviteFriendsSheet.tsx')).toContain('<RowsCard testID="crew-link">')
    expect(src('components/crews/RowsCard.tsx')).toContain("card: { borderRadius: RADIUS.sheet, backgroundColor: COLOR.surface")
    // Negative control: the plate tuned to Android's old #242121 sheet is gone.
    expect(src('components/crews/RowsCard.tsx')).not.toContain('onSheet')
  })
  it('is shared with the one link builder’s words, through the system sheet', () => {
    expect(src('app/crews/[crewId].tsx')).toContain("shareNatively({ kind: 'crew', name: crew.name, url: result.data.url })")
  })
})
