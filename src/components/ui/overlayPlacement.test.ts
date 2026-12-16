import assert from 'node:assert/strict'
import { keepKeyboardPopupTop, keyboardOverlapInWindow, overlayBand, overlayCardTop, overlayCardTopForPopup } from './overlayPlacement.ts'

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
