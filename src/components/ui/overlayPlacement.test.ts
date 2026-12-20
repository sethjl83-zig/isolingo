import assert from 'node:assert/strict'
import {
  beginPopup,
  keepKeyboardPopupTop,
  keyboardOverlapInWindow,
  overlayBand,
  overlayCardTop,
  overlayCardTopForPopup,
  stepPopup,
  type PopupSnapshot,
} from './overlayPlacement.ts'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const CARD = 300

type Row = {
  name: string
  screenHeight: number
  windowHeight: number
  insetTop: number
  insetBottom: number
  keyboardHeight: number
  cardHeight: number
}

const rows: Row[] = [
  { name: 'iPhone 16 keyboard 291', screenHeight: 852, windowHeight: 852, insetTop: 59, insetBottom: 34, keyboardHeight: 291, cardHeight: CARD },
  { name: 'iPhone 16 keyboard 336', screenHeight: 852, windowHeight: 852, insetTop: 59, insetBottom: 34, keyboardHeight: 336, cardHeight: CARD },
  { name: 'iPhone SE keyboard 216', screenHeight: 667, windowHeight: 667, insetTop: 20, insetBottom: 0, keyboardHeight: 216, cardHeight: CARD },
  { name: 'iPhone SE keyboard 260', screenHeight: 667, windowHeight: 667, insetTop: 20, insetBottom: 0, keyboardHeight: 260, cardHeight: CARD },
  { name: 'iPhone 16 keyboard closed', screenHeight: 852, windowHeight: 852, insetTop: 59, insetBottom: 34, keyboardHeight: 0, cardHeight: CARD },
  { name: 'iPhone SE keyboard closed', screenHeight: 667, windowHeight: 667, insetTop: 20, insetBottom: 0, keyboardHeight: 0, cardHeight: CARD },
  { name: 'Android 412x915 resized', screenHeight: 915, windowHeight: 595, insetTop: 48, insetBottom: 24, keyboardHeight: 320, cardHeight: CARD },
  { name: 'Android 412x915 closed', screenHeight: 915, windowHeight: 915, insetTop: 48, insetBottom: 24, keyboardHeight: 0, cardHeight: CARD },
  { name: 'iPhone 16 keyboard 291 card too tall', screenHeight: 852, windowHeight: 852, insetTop: 59, insetBottom: 34, keyboardHeight: 291, cardHeight: 800 },
]

const table = rows.map(row => {
  const top = overlayCardTop(row)
  const band = overlayBand(row)
  const bandHeight = Math.max(0, band.bottom - band.top)
  const visible = Math.min(row.cardHeight, bandHeight)
  const cardBottom = top + visible
  const overlap = keyboardOverlapInWindow(row.screenHeight, row.windowHeight, row.keyboardHeight)
  const limit = row.windowHeight - (overlap > 0 ? overlap : row.insetBottom)
  assert.ok(top >= row.insetTop, `${row.name} starts below the top inset`)
  assert.ok(cardBottom <= limit + 0.01, `${row.name} card bottom ${cardBottom} passes ${limit}`)
  assert.ok(top + visible <= band.bottom + 0.01, `${row.name} stays inside the band`)
  if (row.cardHeight > bandHeight) {
    assert.equal(top, band.top, `${row.name} tall card starts at the top of the band`)
  } else {
    const slackAbove = top - band.top
    const slackBelow = band.bottom - cardBottom
    assert.ok(Math.abs(slackAbove - slackBelow) < 0.01, `${row.name} is centered`)
  }
  return {
    case: row.name,
    top: Math.round(top * 10) / 10,
    cardBottom: Math.round(cardBottom * 10) / 10,
    bandTop: band.top,
    bandBottom: band.bottom,
    overlap,
    aboveKeyboardOrSafeBottom: Math.round((limit - cardBottom) * 10) / 10,
  }
})

console.table(table)

const android = rows[6]
assert.equal(
  keyboardOverlapInWindow(android.screenHeight, android.windowHeight, android.keyboardHeight),
  0,
  'a resized Android window does not subtract the keyboard again',
)
const notResized = keyboardOverlapInWindow(915, 915, 320)
assert.equal(notResized, 320, 'a full Android window still subtracts the keyboard')

const CARD_H = 300
const ios = { screenHeight: 852, windowHeight: 852, insetTop: 59, insetBottom: 34, cardHeight: CARD_H }
const androidOpen = { screenHeight: 915, windowHeight: 595, insetTop: 48, insetBottom: 24, cardHeight: CARD_H, keyboardHeight: 320 }
const androidClosed = { screenHeight: 915, windowHeight: 915, insetTop: 48, insetBottom: 24, cardHeight: CARD_H, keyboardHeight: 0 }

/** Popups that can open while a typing field is focused. */
const popups: { name: string; closesKeyboard: boolean }[] = [
  { name: 'Deck Options', closesKeyboard: true },
  { name: 'Choose Words to Remove', closesKeyboard: true },
  { name: 'Discard your selection', closesKeyboard: true },
  { name: 'Your Deck Is Small', closesKeyboard: true },
  { name: 'Your Deck Is Empty', closesKeyboard: true },
  { name: 'This list has no words', closesKeyboard: true },
  { name: 'Which word picker', closesKeyboard: true },
  { name: 'Remove confirmation', closesKeyboard: false },
  { name: 'Replace confirmation', closesKeyboard: false },
  { name: 'Pause confirmation', closesKeyboard: false },
  { name: 'Frequency', closesKeyboard: false },
  { name: 'Vocab bank remove or save', closesKeyboard: false },
  { name: 'Add Missing Word validation', closesKeyboard: false },
  { name: "Why 'el agua'", closesKeyboard: false },
]

for (const popup of popups) {
  const closed = overlayCardTopForPopup({
    ...ios,
    keyboardHeight: 0,
    closesKeyboard: popup.closesKeyboard,
    restingWindowHeight: ios.windowHeight,
  })
  const firstFrame = overlayCardTopForPopup({
    ...ios,
    keyboardHeight: 336,
    closesKeyboard: popup.closesKeyboard,
    restingWindowHeight: ios.windowHeight,
  })
  const androidFirst = overlayCardTopForPopup({
    ...androidOpen,
    closesKeyboard: popup.closesKeyboard,
    restingWindowHeight: androidClosed.windowHeight,
  })
  const androidAfter = overlayCardTopForPopup({
    ...androidClosed,
    closesKeyboard: popup.closesKeyboard,
    restingWindowHeight: androidClosed.windowHeight,
  })
  if (popup.closesKeyboard) {
    assert.equal(firstFrame, closed, `${popup.name} iOS first frame matches keyboard down`)
    assert.equal(androidFirst, androidAfter, `${popup.name} Android first frame matches keyboard down`)
  } else {
    assert.ok(firstFrame < closed, `${popup.name} stays above the iOS keyboard`)
    assert.equal(
      androidFirst,
      overlayCardTop({ ...androidOpen, cardHeight: CARD_H }),
      `${popup.name} still uses the resized Android window`,
    )
  }
}
console.log('popup keyboard placement ok')

const openIos = {
  openScreenHeight: 852,
  openWindowHeight: 852,
  openKeyboardHeight: 291,
  openInsetTop: 59,
  openInsetBottom: 34,
  cardHeight: 280,
  windowHeight: 852,
  insetTop: 59,
  insetBottom: 34,
}
const opened = keepKeyboardPopupTop(openIos)
const keyboardDown = keepKeyboardPopupTop({ ...openIos, windowHeight: 852 })
const keyboardBack = keepKeyboardPopupTop({ ...openIos, windowHeight: 852 })
assert.equal(keyboardDown, opened, 'iOS keyboard collapse keeps the open top')
assert.equal(keyboardBack, opened, 'iOS keyboard return keeps the open top')
const recentered = overlayCardTop({
  screenHeight: 852,
  windowHeight: 852,
  insetTop: 59,
  insetBottom: 34,
  keyboardHeight: 0,
  cardHeight: 280,
})
assert.notEqual(opened, recentered, 'frozen top is not the keyboard-down center')

const openAndroid = {
  openScreenHeight: 915,
  openWindowHeight: 595,
  openKeyboardHeight: 320,
  openInsetTop: 48,
  openInsetBottom: 24,
  cardHeight: 300,
  windowHeight: 595,
  insetTop: 48,
  insetBottom: 24,
}
const androidOpened = keepKeyboardPopupTop(openAndroid)
const androidGrown = keepKeyboardPopupTop({ ...openAndroid, windowHeight: 915 })
assert.equal(androidGrown, androidOpened, 'Android window growth keeps the open top')
const androidShrunk = keepKeyboardPopupTop({ ...openAndroid, windowHeight: 480 })
const shrunkRecenter = overlayCardTop({
  screenHeight: 915,
  windowHeight: 480,
  insetTop: 48,
  insetBottom: 24,
  keyboardHeight: 0,
  cardHeight: 300,
})
assert.ok(androidShrunk < androidOpened, 'a shorter window moves the card up')
assert.notEqual(androidShrunk, shrunkRecenter, 'the clamp is not a new center')
assert.ok(androidShrunk + 300 <= 480 - 24 - 16, 'the clamped card stays inside the window')

const freezeRows = [
  { case: 'open, keyboard 291', top: opened },
  { case: 'keyboard height 0', top: keyboardDown },
  { case: 'keyboard height 291 again', top: keyboardBack },
  { case: 'Android open', top: androidOpened },
  { case: 'Android window grows', top: androidGrown },
  { case: 'Android window shrinks', top: Math.round(androidShrunk * 10) / 10 },
]
console.table(freezeRows)

function snap(patch: Partial<PopupSnapshot>): PopupSnapshot {
  return {
    closesKeyboard: false,
    screenHeight: 852,
    windowHeight: 852,
    restingWindowHeight: 852,
    keyboardHeight: 0,
    keyboardKnown: false,
    insetTop: 59,
    insetBottom: 34,
    insetsKnown: false,
    cardHeight: 280,
    cardKnown: false,
    frameY: 0,
    frameKnown: false,
    windowSettled: false,
    ...patch,
  }
}

const measured = {
  cardHeight: 280,
  cardKnown: true,
  frameKnown: true,
  windowSettled: true,
}

let popup = beginPopup(snap(measured))
assert.equal(popup.locked, false, 'first frame with no keyboard event and no inset stays hidden')

popup = stepPopup(popup, { type: 'insets', top: 59, bottom: 34 })
assert.equal(popup.locked, false, 'an inset alone does not show a keep-open sheet')

popup = stepPopup(popup, { type: 'keyboard', height: 291 })
assert.equal(popup.locked, true, 'the late keyboard event shows the sheet')
const openTop = popup.top
assert.equal(openTop, 170, 'keep-open top above a 291 keyboard')

popup = stepPopup(popup, { type: 'keyboard', height: 0 })
assert.equal(popup.top, openTop, 'keyboard down after open does not move')
popup = stepPopup(popup, { type: 'keyboard', height: 291 })
assert.equal(popup.top, openTop, 'keyboard up again does not move')
popup = stepPopup(popup, { type: 'insets', top: 70, bottom: 40 })
assert.equal(popup.top, openTop, 'a late inset after open does not move')
popup = stepPopup(popup, { type: 'card', height: 310, settled: true })
assert.equal(popup.top, openTop, 'a later card measurement does not move')
assert.equal(popup.cardHeight, 280, 'the locked height stays')

const shrunkPopup = stepPopup(popup, { type: 'window', height: 480, settled: true })
assert.equal(shrunkPopup.top, 150, 'a shorter window clamps')
const recenteredShort = overlayCardTop({
  screenHeight: 852,
  windowHeight: 480,
  insetTop: 59,
  insetBottom: 34,
  keyboardHeight: 0,
  cardHeight: 280,
})
assert.notEqual(shrunkPopup.top, recenteredShort, 'the clamp is not a new center')
const grownPopup = stepPopup(shrunkPopup, { type: 'window', height: 852, settled: true })
assert.equal(grownPopup.top, openTop, 'the window growing back restores the open top')

let waitingCard = beginPopup(snap({
  ...measured,
  cardKnown: false,
  keyboardKnown: true,
  keyboardHeight: 291,
  insetsKnown: true,
}))
assert.equal(waitingCard.locked, false, 'an unsettled card stays hidden')
waitingCard = stepPopup(waitingCard, { type: 'card', height: 280, settled: true })
assert.equal(waitingCard.locked, true)
assert.equal(waitingCard.top, openTop)

let fullScreen = beginPopup(snap({
  ...measured,
  closesKeyboard: true,
  keyboardKnown: false,
  insetsKnown: true,
}))
assert.equal(fullScreen.locked, true, 'a full window does not wait for a keyboard event')
const fullTop = fullScreen.top
fullScreen = stepPopup(fullScreen, { type: 'keyboard', height: 336 })
assert.equal(fullScreen.top, fullTop, 'a keyboard event does not move a close-keyboard sheet')

let waited = beginPopup(snap({
  ...measured,
  keyboardWaitExpired: true,
  keyboardKnown: false,
  insetsKnown: true,
}))
assert.equal(waited.locked, true, 'no keyboard report after the wait shows the sheet')
assert.equal(waited.top, fullTop, 'the wait uses the full-window center')

let keyboardAlreadyUp = beginPopup(snap({
  ...measured,
  keyboardWaitExpired: true,
  keyboardKnown: true,
  keyboardHeight: 291,
  insetsKnown: true,
}))
assert.equal(keyboardAlreadyUp.locked, true, 'a known keyboard does not wait')
assert.equal(keyboardAlreadyUp.top, openTop, 'a known keyboard still places above it')
keyboardAlreadyUp = stepPopup(keyboardAlreadyUp, { type: 'keyboard', height: 0 })
assert.equal(keyboardAlreadyUp.top, openTop, 'a later keyboard change does not move a locked sheet')

let androidShort = beginPopup(snap({
  ...measured,
  closesKeyboard: true,
  screenHeight: 915,
  windowHeight: 595,
  restingWindowHeight: 0,
  keyboardHeight: 0,
  keyboardKnown: true,
  insetTop: 48,
  insetBottom: 24,
  insetsKnown: true,
  cardHeight: 300,
  windowSettled: false,
}))
assert.equal(androidShort.locked, false, 'a short Android window still changing stays hidden')
androidShort = stepPopup(androidShort, {
  type: 'window',
  height: 915,
  restingWindowHeight: 915,
  settled: true,
})
assert.equal(androidShort.locked, true, 'the full Android window shows the sheet')
const androidFullTop = overlayCardTop({
  screenHeight: 915,
  windowHeight: 915,
  insetTop: 48,
  insetBottom: 24,
  keyboardHeight: 0,
  cardHeight: 300,
})
assert.equal(androidShort.top, androidFullTop, 'the shown top is the full-screen center')

let androidKeyboardUp = beginPopup(snap({
  ...measured,
  closesKeyboard: true,
  screenHeight: 915,
  windowHeight: 595,
  restingWindowHeight: 915,
  keyboardHeight: 320,
  keyboardKnown: true,
  insetTop: 48,
  insetBottom: 24,
  insetsKnown: true,
  cardHeight: 300,
  windowSettled: false,
}))
assert.equal(androidKeyboardUp.locked, true, 'keyboard still up already has the full-screen target')
assert.equal(androidKeyboardUp.top, androidFullTop)

const revealRows = [
  { case: 'no keyboard event yet', locked: false, top: 0 },
  { case: 'late keyboard 291', locked: true, top: openTop },
  { case: 'keyboard then 0', locked: true, top: openTop },
  { case: 'late inset after open', locked: true, top: openTop },
  { case: 'window 480 clamp', locked: true, top: shrunkPopup.top },
  { case: 'window back to 852', locked: true, top: grownPopup.top },
  { case: 'close-keyboard, no keyboard event', locked: true, top: fullTop },
  { case: 'Android short, not settled', locked: false, top: 0 },
  { case: 'Android window grew', locked: true, top: androidFullTop },
]
console.table(revealRows)

const overlaySource = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'CenteredOverlay.tsx'),
  'utf8',
)
assert.equal(overlaySource.includes('useNativeDriver: true'), true)
assert.equal(overlaySource.includes('POPUP_FADE_MS'), true)
assert.equal(overlaySource.includes('POPUP_KEYBOARD_WAIT_MS'), true)
assert.equal(overlaySource.includes('keyboardIsUpOrOpening'), true)
assert.equal(overlaySource.includes("pointerEvents={revealed ? 'box-none' : 'none'}"), true)
assert.equal(overlaySource.includes("new Animated.Value(0)"), true)

const dashboardSource = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../app/dashboard.tsx'),
  'utf8',
)
assert.equal(dashboardSource.includes('<Modal'), false, 'the language sheet is not a native modal')
assert.equal(dashboardSource.includes('closesKeyboard'), true)
assert.equal(dashboardSource.includes('<SheetHost'), true)
