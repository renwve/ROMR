import { type ReactNode, useState } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

import { colors, fonts, shadows } from '@/constants/theme';

// A labelled text field in the style of "Saved - New Collection"'s name field:
// a white box with a white200 outline and a soft shadow, outlined in blue300
// while typing. `hint` sits under it in gray400 (a character count, a format).
export function TextField({
  label,
  hint,
  multiline,
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { label: string; hint?: ReactNode }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, focused && styles.boxFocused]}>
        <TextInput
          placeholderTextColor={colors.gray400}
          selectionColor={colors.blue300}
          multiline={multiline}
          {...props}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.multiline, style]}
        />
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 8,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.8,
    color: colors.blue900,
  },
  box: {
    minHeight: 56,
    justifyContent: 'center',
    padding: 4,
    borderWidth: 1,
    borderColor: colors.white200,
    borderRadius: 12,
    backgroundColor: colors.white100,
    boxShadow: shadows.soft,
  },
  boxFocused: {
    borderColor: colors.blue300,
  },
  input: {
    height: 46,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontFamily: fonts.regular,
    fontSize: 16,
    letterSpacing: -0.8,
    color: colors.dark800,
    includeFontPadding: false,
    // No browser focus ring; the box's own outline shows focus.
    outlineWidth: 0,
  },
  multiline: {
    height: undefined,
    minHeight: 88,
    paddingVertical: 12,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: -0.7,
    color: colors.gray400,
  },
});
