import { router, useIsFocused } from 'expo-router'
import { createContext, useContext, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react'
import { BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native'
import { KeyboardEvents, useKeyboardContext } from 'react-native-keyboard-controller'
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'

import { IconButton } from '../ds/IconButton'
import { GroundProvider } from '../ds/shared'
import { FieldLabelCase } from '../ds/TextField'
import { Material } from '../ui/Material'
import { barTop } from '../../lib/barGeometry'
import { COLOR, DURATION, EASING, RADIUS, SPACE } from '../../lib/design/tokens'
import { emailSheet, handover, inContent, landingUnder, revealOffset, SHEET, sheetHeight } from '../../lib/emailSheet'
import { useReducedMotion } from '../../lib/motion'

/*
 * Flow 1c, option C (owner's pick, 2026-11-04): "the landing goes on". The email screens are this one sheet (the solid sheet material, D-075) over
 * the landing (the routes are transparent modals, app/_layout.tsx). It rises from the foot of the screen, or grows out of
 * the sheet before it, and goes back the way it came on Back. It sits on the keyboard, its title
 * steps aside while the keys are up, and past the room under the back button its stack scrolls.
 * Geometry: lib/emailSheet.ts. Board: mockups/redesign-2026-11/email-sign-in (element-boxes.json).
 */

/** The rise: the board's 520 ms on the sheet curve; Back shrinks it on the exit curve. */
const GROW = { ms: DURATION.long, easing: Easing.bezier(...EASING.sheet) }
const SHRINK = { ms: DURATION.medium, easing: Easing.bezier(...EASING.exit) }
/** Sign-up's two fields open, and the sheet follows, over `base`. */
const STACK_MS = DURATION.base

/** The sheet's own error, among the stack's pieces. */
const ERROR = 'error'

type Box = { top: number; bottom: number }
const goBack = () => router.back()
const Items = createContext<((name: string, piece: View | null) => void) | null>(null)

/** A piece of the sheet's stack the scroll can bring into view by name (a field), or keep clear of (`switch`). */
export function SheetItem({ name, children }: { name: string; children: ReactNode }) {
  const report = useContext(Items)
  return <View ref={(piece) => report?.(name, piece)}>{children}</View>
}

export type EmailSheetHandle = {
  /** Brings a refused `SheetItem` that takes no focus into view, and keeps it there as the keyboard goes. */
  showRefusal: (item: string) => void
}

export function EmailSheet({ ref, title, children, error, dock, reveal, drivesLanding = false, testID }: {
  ref?: Ref<EmailSheetHandle>
  /** The heading, stepped aside while the keyboard is up. Null for a sheet whose heading is in its stack. */
  title: ReactNode
  /** The stack under the title: the switch, the fields. */
  children: ReactNode
  /** The card for the whole form (the server's refusal), the last of the stack: scrolled over the dock as it comes. */
  error?: ReactNode
  /** The sheet's foot: the primary and what goes with it. */
  dock: ReactNode
  /** The `SheetItem` to keep in view while the keyboard is up (the focused field). */
  reveal?: string | null
  /** The first sheet over the landing: its growth is the landing's handover (its words and buttons leave). */
  drivesLanding?: boolean
  testID?: string
}) {
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const android = Platform.OS === 'android'
  const reduceMotion = useReducedMotion()
  const focused = useIsFocused()
  const shared = emailSheet()
  const kb = useKeyboardContext().reanimated
  const lift = useDerivedValue(() => Math.max(0, -kb.height.get()))

  // Where it grows from: the sheet before it, else the foot of the screen.
  const [from] = useState(() => shared.height.get())
  const [alone] = useState(() => !landingUnder())
  const grow = useSharedValue(0)
  const titleH = useSharedValue(0)
  const stackH = useSharedValue(0)
  const dockH = useSharedValue(0)
  const stackWas = useRef<number | null>(null)

  useEffect(() => {
    grow.set(withTiming(1, { duration: reduceMotion ? DURATION.base : GROW.ms, easing: reduceMotion ? Easing.linear : GROW.easing }))
  }, [grow, reduceMotion])

  const height = useDerivedValue(() => {
    const p = kb.progress.get()
    const content = (titleH.get() + (titleH.get() > 0 ? SHEET.titleGap : 0)) * (1 - p) + stackH.get()
    const target = sheetHeight({ content, dock: dockH.get(), lift: lift.get(), windowHeight: window.height, insetTop: insets.top, insetBottom: insets.bottom, android })
    // Reduce Motion: no growth, the sheet is its size and only fades in.
    return reduceMotion ? target : from + (target - from) * grow.get()
  })

  // The landing reads the handover's progress; a sheet over this one grows from its height.
  useAnimatedReaction(
    () => [grow.get(), height.get()] as const,
    ([g, h]) => {
      if (!focused) return
      if (drivesLanding) shared.progress.set(g)
      shared.height.set(h)
    },
    [focused, drivesLanding]
  )
  useEffect(
    () => () => {
      if (!drivesLanding) return
      shared.progress.set(0)
      shared.height.set(0)
    },
    [drivesLanding, shared]
  )

  const close = () => {
    grow.set(
      withTiming(0, { duration: reduceMotion ? DURATION.base : SHRINK.ms, easing: SHRINK.easing }, (done) => {
        if (done) scheduleOnRN(goBack)
      })
    )
  }
  useEffect(() => {
    if (!focused || !android) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => sub.remove()
  })

  // The stack's pieces, by name, for the scroll; the scroll's own size.
  const pieces = useRef(new Map<string, View | null>())
  const stack = useRef<View>(null)
  const view = useRef({ visible: 0, content: 0 })
  const scroll = useRef<ScrollView>(null)
  const revealed = useRef(reveal)
  /** What is revealed is a refusal, not the focused field: it is shown with the keys away as well. */
  const refusal = useRef(false)
  /**
   * Where a piece is in the stack, measured when it is asked for: a layout event gives its place in its own wrapper, and
   * sign-up's Name and Age share one, so neither was ever scrolled to. The answer comes before `measureLayout` returns.
   */
  const boxOf = (name: string): Box | undefined => {
    let box: Box | undefined
    if (stack.current) pieces.current.get(name)?.measureLayout(stack.current, (_x, top, _w, h) => (box = { top, bottom: top + h }))
    return box
  }
  const show = (name?: string | null, keysUp = Keyboard.isVisible()) => {
    const box = name ? boxOf(name) : undefined
    if (!box) {
      // A refused item that has left the stack (sign-up's Age, on Sign in) is not asked for when it is back.
      refusal.current = false
      return
    }
    // With the keys up the title has stepped aside (its block is 0); at rest it is there.
    const titleBlock = keysUp ? 0 : titleH.get() + (titleH.get() > 0 ? SHEET.titleGap : 0)
    const field = inContent(box, titleBlock)
    const floor = inContent(boxOf('switch') ?? { top: 0, bottom: 0 }, titleBlock).bottom + SHEET.gap
    scroll.current?.scrollTo({ y: revealOffset(field, view.current.visible, view.current.content, floor), animated: !reduceMotion })
  }
  // On a new focus, and once the keyboard has landed (the sheet's room is known then); when it goes, back to the top,
  // so the title that steps back in is never left scrolled away (a drive: sign-up opened 54 pt down, its title gone).
  useEffect(() => {
    const showField = () => {
      revealed.current = reveal
      refusal.current = false
      show(reveal)
    }
    showField()
    const shown = KeyboardEvents.addListener('keyboardDidShow', showField)
    const hidden = KeyboardEvents.addListener('keyboardDidHide', () => {
      if (refusal.current) show(revealed.current, false)
      else scroll.current?.scrollTo({ y: 0, animated: !reduceMotion })
    })
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [reveal]) // eslint-disable-line react-hooks/exhaustive-deps

  // The latest to ask is kept in view: the sheet's own error as it comes, then the next field to take the focus.
  const hasError = Boolean(error)
  useEffect(() => {
    // An error that goes takes only itself out of view: the refusal that took its place stays.
    if (!hasError && revealed.current !== ERROR) return
    revealed.current = hasError ? ERROR : reveal
    refusal.current = hasError
  }, [hasError]) // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    showRefusal: (item) => {
      revealed.current = item
      refusal.current = true
      show(item)
    },
  }))

  /**
   * A line that arrived under the focused field (a refusal) is kept over the button too, once the sheet has its new size.
   * The sheet's own error is shown with the keys away as well: "go" puts them away before the server answers. So is a
   * refused item that took no focus.
   */
  const showGrown = () => {
    if (Keyboard.isVisible() || refusal.current) show(revealed.current)
  }

  // Under a sheet over it (forgot-password over sign-in) this one steps out of sight, and comes back with Back.
  const sheetStyle = useAnimatedStyle(() => ({ height: height.get(), bottom: lift.get(), opacity: focused ? 1 : 0 }), [focused])
  const formStyle = useAnimatedStyle(() => ({ opacity: handover(grow.get()).form }))
  const actionsStyle = useAnimatedStyle(() => ({ opacity: handover(grow.get()).actions, paddingBottom: Math.max(0, insets.bottom - lift.get()) + SHEET.foot }))
  const titleStyle = useAnimatedStyle(() => {
    const p = kb.progress.get()
    if (titleH.get() === 0) return { opacity: 1 - p }
    return { height: (titleH.get() + SHEET.titleGap) * (1 - p), opacity: 1 - p }
  })
  const backStyle = useAnimatedStyle(() => ({ opacity: grow.get() }))

  return (
    <View testID={testID} style={StyleSheet.absoluteFill} pointerEvents={focused ? 'box-none' : 'none'} accessibilityViewIsModal>
      {/* A link straight to the form has no landing under it: plain ink. */}
      {alone ? <View testID={testID && `${testID}-ink`} style={[StyleSheet.absoluteFill, styles.ink]} /> : null}
      {/* A tap on what shows above the sheet puts the keyboard away; it is not a control, so it is not announced. */}
      <Pressable testID={testID && `${testID}-sky`} accessible={false} importantForAccessibility="no" onPress={Keyboard.dismiss} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.back, { top: barTop(insets.top) }, backStyle]}>
        <IconButton icon={android ? 'arrow-left' : 'chevron-left'} accessibilityLabel="Back" onPress={close} testID={testID && `${testID}-back`} />
      </Animated.View>
      <Animated.View testID={testID && `${testID}-sheet`} style={[styles.sheet, sheetStyle]}>
        <Material role="sheet" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.round]} />
        <GroundProvider value="sheet">
          <Animated.View style={[styles.flex, formStyle]}>
            <ScrollView
              ref={scroll}
              testID={testID && `${testID}-scroll`}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.stack}
              onLayout={(e) => (view.current.visible = e.nativeEvent.layout.height)}
              onContentSizeChange={(_w, h) => (view.current.content = h)}
            >
              <Items.Provider value={(name, piece) => pieces.current.set(name, piece)}>
                {title ? (
                  <Animated.View style={[styles.clip, titleStyle]}>
                    {/*
                      Its own height, never the wrapper's: collapsed under the keys, a shrinking title measured 0, the
                      wrapper's height was then left at 0, and the title never came back (a drive, 2026-11-05).
                    */}
                    <View testID={testID && `${testID}-title`} style={styles.title} onLayout={(e) => e.nativeEvent.layout.height > 0 && titleH.set(e.nativeEvent.layout.height)}>
                      {title}
                    </View>
                  </Animated.View>
                ) : null}
                <View
                  ref={stack}
                  onLayout={(e) => {
                    const h = e.nativeEvent.layout.height
                    // Moved, not resized: the title stepping aside carries the stack up with it, frame by frame.
                    if (h === stackWas.current) return
                    const first = stackWas.current === null
                    stackWas.current = h
                    // The first size is taken as it is; a change after (sign-up's fields, an error line) eases, and the sheet with it.
                    stackH.set(first ? h : withTiming(h, { duration: reduceMotion ? 0 : STACK_MS }, (done) => {
                      if (done) scheduleOnRN(showGrown)
                    }))
                  }}
                  style={styles.rest}
                >
                  <FieldLabelCase.Provider value="sentence">{children}</FieldLabelCase.Provider>
                  {error ? <SheetItem name={ERROR}>{error}</SheetItem> : null}
                </View>
              </Items.Provider>
            </ScrollView>
          </Animated.View>
          <Animated.View style={[styles.dock, actionsStyle]}>
            <View onLayout={(e) => dockH.set(e.nativeEvent.layout.height)} style={styles.dockInner}>
              {dock}
            </View>
          </Animated.View>
        </GroundProvider>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  ink: { backgroundColor: COLOR.ink },
  back: { position: 'absolute', left: SPACE.lg, zIndex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, overflow: 'hidden', borderTopLeftRadius: RADIUS.card, borderTopRightRadius: RADIUS.card },
  round: { borderTopLeftRadius: RADIUS.card, borderTopRightRadius: RADIUS.card },
  stack: { paddingTop: SHEET.padTop, paddingHorizontal: SPACE.gutter },
  clip: { overflow: 'hidden' },
  title: { flexShrink: 0 },
  rest: { gap: SHEET.gap },
  dock: { paddingTop: SHEET.gap, paddingHorizontal: SPACE.gutter },
  dockInner: { gap: SPACE.xs },
})
