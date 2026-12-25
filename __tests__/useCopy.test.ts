/** The tick that answers a copy: on once the clipboard took it, off `COPIED_MS` later, and a second copy starts the time again. */
import { act, renderHook } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'

import { COPIED_MS, useCopy } from '../lib/useCopy'

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
const mockToast = jest.fn()
jest.mock('../components/Toast', () => ({ useToast: () => ({ showToast: mockToast }) }))

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
})
afterEach(() => jest.useRealTimers())

it('a second copy holds the tick for the whole time again', async () => {
  const { result } = await renderHook(() => useCopy('1.0.0 (1)'))
  expect(result.current.copied).toBe(false)
  await act(async () => result.current.copy())
  await act(async () => jest.advanceTimersByTime(COPIED_MS - 100))
  await act(async () => result.current.copy())
  await act(async () => jest.advanceTimersByTime(COPIED_MS - 100))
  expect(result.current.copied).toBe(true)
  await act(async () => jest.advanceTimersByTime(100))
  expect(result.current.copied).toBe(false)
  expect(Clipboard.setStringAsync).toHaveBeenCalledTimes(2)
  expect(mockToast).toHaveBeenCalledWith('Copied 1.0.0 (1)', 'success')
})

it('a refused copy never ticks', async () => {
  ;(Clipboard.setStringAsync as jest.Mock).mockRejectedValueOnce(new Error('no'))
  const { result } = await renderHook(() => useCopy('1.0.0 (1)'))
  await act(async () => result.current.copy())
  expect(result.current.copied).toBe(false)
  expect(mockToast).toHaveBeenCalledWith("Couldn’t copy that. Try again.", 'error')
})

it('leaves no timer behind when the screen closes', async () => {
  const { result, unmount } = await renderHook(() => useCopy('1.0.0 (1)'))
  const clear = jest.spyOn(global, 'clearTimeout')
  const set = jest.spyOn(global, 'setTimeout')
  await act(async () => result.current.copy())
  const ours = set.mock.results[set.mock.calls.findIndex(([, ms]) => ms === COPIED_MS)]?.value
  expect(ours).toBeDefined()
  await unmount()
  expect(clear).toHaveBeenCalledWith(ours)
})
