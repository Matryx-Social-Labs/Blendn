/*
 * The landing's Lockup at mock-up 01's size: 40 pt tall, the art's own width (133.5). A percentage width once resolved against
 * the image itself and drew it 14% small (the mockup diff, 2026-11-05), so both sides are numbers.
 */
import { render, screen } from '@testing-library/react-native'
import React from 'react'
import { StyleSheet } from 'react-native'

import { Lockup } from '../components/onboarding/Lockup'

it('is 40 tall at the art’s own width, with no percentage anywhere in its size', async () => {
  await render(<Lockup testID="l" />)
  const style = StyleSheet.flatten(screen.getByTestId('l-image', { includeHiddenElements: true }).props.style)
  expect(style.height).toBe(40)
  expect(style.width).toBeCloseTo(40 * (674 / 202), 0)
  expect(style.maxWidth).toBeUndefined()
})
