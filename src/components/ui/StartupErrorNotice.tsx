/**
 * Shown on the dashboard when the previous launch stored a JavaScript error.
 * Dismiss clears only that key. Copy does not.
 */
import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { HomeFonts } from '@/constants/homeFonts';
import BalancedText from '@/src/components/ui/BalancedText';
import { clearLastError, readLastError, type LastErrorRecord } from '@/src/diagnostics/lastError';

function copyText(value: string): void {
  const reactNative = require('react-native') as {
    Clipboard?: { setString: (text: string) => void };
  };
  reactNative.Clipboard?.setString(value);
}

export default function StartupErrorNotice() {
  const [record, setRecord] = useState<LastErrorRecord | null>(null);
  const [copied, setCopied] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void readLastError().then(next => {
        if (active) setRecord(next);
      });
      return () => {
        active = false;
      };
    }, []),
  );

  if (!record) return null;

  const text = [record.message, record.stack, record.version, record.timestamp]
    .filter(part => part.length > 0)
    .join('\n');

  return (
    <View style={styles.card}>
      <BalancedText style={styles.title}>The last launch hit an error</BalancedText>
      <Text style={styles.message} selectable numberOfLines={4}>
        {record.message}
      </Text>
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.button}
          onPress={() => {
            copyText(text);
            setCopied(true);
          }}
          activeOpacity={0.75}
        >
          <Text style={styles.buttonLabel}>{copied ? 'Copied' : 'Copy'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.button}
          onPress={() => {
            void clearLastError();
            setRecord(null);
          }}
          activeOpacity={0.75}
        >
          <Text style={styles.buttonLabel}>Dismiss</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#F74856',
  },
  title: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 14,
    color: '#F74856',
  },
  message: {
    fontFamily: HomeFonts.jakartaRegular,
    fontWeight: 'normal',
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(0,0,0,0.7)',
  },
  actions: {
    flexDirection: 'row',
    gap: 16,
  },
  button: {
    minHeight: 32,
    justifyContent: 'center',
  },
  buttonLabel: {
    fontFamily: HomeFonts.interSemiBold,
    fontWeight: 'normal',
    fontSize: 14,
    color: '#5E51A4',
  },
});
