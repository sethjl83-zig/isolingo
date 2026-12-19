/**
 * Plus and minus rows for one card-frequency mix. Two types stay linked.
 * A press steps 1%. Holding the button repeats, then speeds up.
 */
import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { HomeFonts } from '@/constants/homeFonts';
import {
  HOLD_FAST_AFTER_MS,
  HOLD_FAST_MS,
  HOLD_SLOW_MS,
  HOLD_START_MS,
  PERCENT_MAX,
  PERCENT_MIN,
  stepLinkedMix,
} from '@/src/utils/linkedPercentMix';

export type MixRow = { id: string; label: string };

type Props = {
  rows: MixRow[];
  values: number[];
  onChange: (next: number[]) => void;
};

function HoldButton({
  label,
  disabled,
  onStep,
}: {
  label: string;
  disabled: boolean;
  onStep: () => void;
}) {
  const timers = useRef<{ delay?: ReturnType<typeof setTimeout>; repeat?: ReturnType<typeof setInterval> }>({});
  const started = useRef(0);
  const onStepRef = useRef(onStep);
  onStepRef.current = onStep;

  const stop = () => {
    if (timers.current.delay) clearTimeout(timers.current.delay);
    if (timers.current.repeat) clearInterval(timers.current.repeat);
    timers.current = {};
  };

  useEffect(() => stop, []);

  const start = () => {
    if (disabled) return;
    stop();
    onStepRef.current();
    started.current = Date.now();
    timers.current.delay = setTimeout(() => {
      timers.current.repeat = setInterval(() => {
        onStepRef.current();
        if (Date.now() - started.current >= HOLD_FAST_AFTER_MS && timers.current.repeat) {
          clearInterval(timers.current.repeat);
          timers.current.repeat = setInterval(() => onStepRef.current(), HOLD_FAST_MS);
        }
      }, HOLD_SLOW_MS);
    }, HOLD_START_MS);
  };

  return (
    <TouchableOpacity
      style={[styles.stepBtn, disabled && styles.stepBtnDisabled]}
      onPressIn={start}
      onPressOut={stop}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.stepBtnLabel}>{label.startsWith('Decrease') ? '−' : '+'}</Text>
    </TouchableOpacity>
  );
}

export default function LinkedPercentMix({ rows, values, onChange }: Props) {
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const step = (index: number, delta: number) => {
    const next = stepLinkedMix(valuesRef.current, index, delta);
    valuesRef.current = next;
    onChangeRef.current(next);
  };
  return (
    <View style={styles.block}>
      {rows.map((row, index) => {
        const value = values[index] ?? 0;
        const atMin = value <= PERCENT_MIN;
        const atMax = value >= PERCENT_MAX;
        return (
          <View key={row.id} style={styles.stepperRow}>
            <Text style={styles.stepperLabel}>{row.label}</Text>
            <View style={styles.stepper}>
              <HoldButton
                label={`Decrease ${row.label}`}
                disabled={atMin}
                onStep={() => step(index, -1)}
              />
              <Text style={styles.stepValue}>{value}%</Text>
              <HoldButton
                label={`Increase ${row.label}`}
                disabled={atMax}
                onStep={() => step(index, 1)}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepperLabel: {
    flex: 1,
    fontFamily: HomeFonts.interMedium,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#25262B',
  },
  stepper: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#5E51A4',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnDisabled: { opacity: 0.4 },
  stepBtnLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 20,
    lineHeight: 24,
    color: '#5E51A4',
  },
  stepValue: {
    minWidth: 52,
    textAlign: 'center',
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 16,
    lineHeight: 24,
    color: '#25262B',
  },
});
