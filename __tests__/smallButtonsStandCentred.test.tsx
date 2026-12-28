/**
 * A small `Button` hugs its label from the start of its parent unless its style says where to stand, whatever the parent's
 * `alignItems`. Under a centred line it read as knocked to the left; beside words, as knocked to the top.
 */
import { render, screen } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet } from 'react-native'

import { PageFooter } from '../components/chat/PageFooter'
import { PagedFooter } from '../components/friends/PagedFooter'
import { ListLoadState } from '../components/onboarding/ListLoadState'

type Node = ReturnType<typeof screen.getByRole>

/** Where the button stands in its parent: the nearest `alignSelf` from the pressable up. */
function stands(button: Node) {
  for (let node: Node | null = button; node; node = node.parent) {
    const self = StyleSheet.flatten(node.props.style)?.alignSelf
    if (self) return self
  }
  return undefined
}

it.each([
  ['the foot of a chat list', <PageFooter key="a" loading={false} failed onRetry={jest.fn()} what="chats" />],
  ['the foot of a people list', <PagedFooter key="b" loading={false} failed onRetry={jest.fn()} />],
  ['a picker that did not load', <ListLoadState key="c" status="error" what="interests" onRetry={jest.fn()} />],
])('Try again stands centred at %s', async (_where, ui) => {
  await render(ui)
  expect(stands(screen.getByRole('button'))).toBe('center')
})
