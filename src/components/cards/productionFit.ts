/**
 * Production card stack above the keyboard.
 * The sense-label line is always reserved. Tile gap, tile height, and the
 * prompt shrink only when that stack does not fit, and only in that order.
 */
import { keyboardOverlapInWindow } from '@/src/components/ui/overlayPlacement'
import {
  ACTION_PAD_BOTTOM_KEYBOARD,
  ACTION_PAD_BOTTOM_KEYBOARD_TIGHT,
  KEYBOARD_OPEN_ROW_PAD,
} from '@/src/components/ui/wordStripInset'

/** Line under the prompt. Text size scales it; a View does not, so callers multiply. */
export const SENSE_LABEL_LINE_HEIGHT = 24
export const SENSE_LABEL_GAP_KEYBOARD = 4
export const SENSE_LABEL_GAP_REST = 12

export const PROMPT_FONT_SIZE = 26
export const PROMPT_LINE_HEIGHT = 33
export const PROMPT_SCALE_MIN = 0.9

export const TILE_WIDTH = 75
export const TILE_HEIGHT = 54
export const TILE_HEIGHT_MIN = 44
export const TILE_GAP = 20
export const TILE_GAP_MIN = 8
export const TILE_RADIUS = 10.8
export const TILE_RADIUS_NEUTER = 8.1

const PROMPT_AREA_MARGIN_KEYBOARD = 4
const INPUT_MARGIN_KEYBOARD = 4
const INPUT_MIN_HEIGHT = 60
const INPUT_VERTICAL_PAD = 24
const INPUT_LINE = 24

/** Header: exit line, slider row, reserved caption, and the wrap's bottom margin. */
const HEADER_ROW_LINE = 22
const HEADER_SLIDER = 12 + 29
const HEADER_CAPTION = 16
const HEADER_MARGIN = 6

/** Bottom chrome while the keyboard is open. Matches FeedbackNote, the action bar, and the word row. */
const FEEDBACK_MARGIN_KEYBOARD = 6
const ACTION_HEIGHT = 48
const STRIP_PAD_KEYBOARD = KEYBOARD_OPEN_ROW_PAD - ACTION_PAD_BOTTOM_KEYBOARD
const STRIP_BUTTON_PAD = 12
const STRIP_BUTTON_BORDER = 2
const STRIP_ICON = 14
const STRIP_LINE = 18

const FIT_TOLERANCE = 1

export type ProductionFitInput = {
  screenHeight: number
  windowHeight: number
  insetTop: number
  /** 0 when the keyboard is closed. Android may already have shrunk the window. */
  keyboardHeight: number
  fontScale: number
  hasTiles: boolean
}

export type ProductionFitStep = 'gap' | 'tiles' | 'prompt'

export type ProductionFit = {
  senseLabelLine: number
  tileGap: number
  tileHeight: number
  promptScale: number
  fits: boolean
  steps: ProductionFitStep[]
  /** Scroll viewport, prompt through the tiles. Negative when the chrome itself does not fit. */
  viewport: number
  blockHeight: number
  /** Padding under Flip and Submit. 8 when nothing tightens. 2 when the raise would tighten. */
  actionPad: number
}

export function senseLabelLineHeight(fontScale: number): number {
  return SENSE_LABEL_LINE_HEIGHT * fontScale
}

export function tileRadius(height: number, neuter: boolean): number {
  const full = neuter ? TILE_RADIUS_NEUTER : TILE_RADIUS
  return full * (height / TILE_HEIGHT)
}

/**
 * Margin under the German tile row. The stylesheet already applies TILE_GAP (20).
 * Return a number only when the fit has lowered that gap.
 */
export function germanTileRowMargin(tileGap: number): number | undefined {
  return tileGap === TILE_GAP ? undefined : tileGap
}

function inputHeight(fontScale: number): number {
  return Math.max(INPUT_MIN_HEIGHT, INPUT_VERTICAL_PAD + INPUT_LINE * fontScale)
}

/** Prompt, reserved label line, type field, and tiles. The gap under the tiles is not in this. */
export function productionBlockHeight(
  fontScale: number,
  promptScale: number,
  tileHeight: number,
): number {
  const prompt = PROMPT_LINE_HEIGHT * fontScale * promptScale
  const label = SENSE_LABEL_GAP_KEYBOARD + senseLabelLineHeight(fontScale)
  return (
    prompt +
    label +
    PROMPT_AREA_MARGIN_KEYBOARD +
    inputHeight(fontScale) +
    INPUT_MARGIN_KEYBOARD +
    tileHeight
  )
}

export function productionHeaderHeight(fontScale: number): number {
  return HEADER_ROW_LINE * fontScale + HEADER_SLIDER + 2 + HEADER_CAPTION * fontScale + HEADER_MARGIN
}

export function productionBottomHeight(
  fontScale: number,
  actionPad: number = ACTION_PAD_BOTTOM_KEYBOARD,
): number {
  const feedbackLine = 20 * fontScale
  const feedback = Math.round((15 + Math.max(20, feedbackLine) + 15) * 0.9)
  const hint = Math.round(4 + 2 + 12 + STRIP_LINE * fontScale)
  const stripButton =
    STRIP_BUTTON_PAD + STRIP_BUTTON_BORDER + Math.max(STRIP_ICON, STRIP_LINE * fontScale)
  return feedback + hint + FEEDBACK_MARGIN_KEYBOARD + ACTION_HEIGHT + actionPad + STRIP_PAD_KEYBOARD + stripButton
}

export function productionScrollViewport(
  input: ProductionFitInput,
  actionPad: number = ACTION_PAD_BOTTOM_KEYBOARD,
): number {
  const overlap = keyboardOverlapInWindow(
    input.screenHeight,
    input.windowHeight,
    input.keyboardHeight,
  )
  const available = input.windowHeight - input.insetTop - overlap
  return available - productionHeaderHeight(input.fontScale) - productionBottomHeight(input.fontScale, actionPad)
}

const FULL: Pick<ProductionFit, 'tileGap' | 'tileHeight' | 'promptScale' | 'steps'> = {
  tileGap: TILE_GAP,
  tileHeight: TILE_HEIGHT,
  promptScale: 1,
  steps: [],
}

/**
 * Tighten only while the prompt, label line, type field, and tiles do not fit.
 * The gap under the tiles is below them, so lowering it does not move them.
 * It still runs first, by at most the overflow and never below 8. Tile height
 * then comes down toward 44, and the prompt toward 90 percent. Each later step
 * stops once the tiles fit.
 */
function resolveProductionFitWithPad(input: ProductionFitInput, actionPad: number): ProductionFit {
  const senseLabelLine = senseLabelLineHeight(input.fontScale)
  const viewport = productionScrollViewport(input, actionPad)
  const tileSpace = input.hasTiles ? TILE_HEIGHT : 0
  const base = {
    senseLabelLine,
    viewport,
    ...FULL,
    blockHeight: productionBlockHeight(input.fontScale, 1, tileSpace),
    fits: true,
    actionPad,
  }

  if (input.keyboardHeight <= 0) return base

  let tileGap = TILE_GAP
  let tileHeight = TILE_HEIGHT
  let promptScale = 1
  const steps: ProductionFitStep[] = []
  let over = base.blockHeight - viewport

  if (over <= FIT_TOLERANCE) return base

  if (input.hasTiles && tileGap > TILE_GAP_MIN) {
    const cut = Math.min(tileGap - TILE_GAP_MIN, over)
    tileGap -= cut
    steps.push('gap')
  }

  if (input.hasTiles && tileHeight > TILE_HEIGHT_MIN) {
    const cut = Math.min(tileHeight - TILE_HEIGHT_MIN, over)
    tileHeight -= cut
    over -= cut
    steps.push('tiles')
  }

  const promptLine = PROMPT_LINE_HEIGHT * input.fontScale
  const promptCutMax = promptLine * (1 - PROMPT_SCALE_MIN)
  if (over > FIT_TOLERANCE && promptCutMax > 0) {
    const cut = Math.min(promptCutMax, over)
    promptScale = 1 - cut / promptLine
    over -= cut
    steps.push('prompt')
  }

  const blockHeight = productionBlockHeight(
    input.fontScale,
    promptScale,
    input.hasTiles ? tileHeight : 0,
  )
  return {
    senseLabelLine,
    tileGap: input.hasTiles ? tileGap : TILE_GAP,
    tileHeight: input.hasTiles ? tileHeight : TILE_HEIGHT,
    promptScale,
    fits: blockHeight <= viewport + FIT_TOLERANCE,
    steps,
    viewport,
    blockHeight,
    actionPad,
  }
}

/**
 * Try the 8-point gap under Flip and Submit. If that needs any tightening,
 * drop the extra 6 points and use the fit from the 2-point gap instead.
 */
export function resolveProductionFit(input: ProductionFitInput): ProductionFit {
  const raised = resolveProductionFitWithPad(input, ACTION_PAD_BOTTOM_KEYBOARD)
  if (input.keyboardHeight <= 0 || raised.steps.length === 0) return raised
  return resolveProductionFitWithPad(input, ACTION_PAD_BOTTOM_KEYBOARD_TIGHT)
}
