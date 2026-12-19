/**
 * Popup title or body. After the first wrap, the lines are rebroken so their
 * lengths stay close, including at large text sizes. The words do not change.
 */
import React, { useState } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';
import { balancedPopupText, keepLastWordsTogether } from '@/src/utils/balancedLines';

type Props = TextProps & {
  children: string;
  style?: StyleProp<TextStyle>;
};

export default function BalancedText({ children, style, ...rest }: Props) {
  const source = typeof children === 'string' ? children : '';
  const [lineCount, setLineCount] = useState(0);
  const [seen, setSeen] = useState(source);
  if (seen !== source) {
    setSeen(source);
    setLineCount(0);
  }
  const display = lineCount > 1
    ? balancedPopupText(source, lineCount)
    : keepLastWordsTogether(source);

  return (
    <Text
      {...rest}
      style={style}
      onTextLayout={event => {
        const next = event.nativeEvent.lines.length;
        if (next > 0 && next !== lineCount) setLineCount(next);
      }}
    >
      {display}
    </Text>
  );
}
