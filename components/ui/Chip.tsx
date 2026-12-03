import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, opacity, radius, space, weight } from '@/constants/theme';

import { AppText } from './AppText';
import { chipScrollOffset } from './chipScroll';

interface ChipProps {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  // In a scrolling row: one line, never shrunk (the row scrolls instead of truncating or wrapping).
  single?: boolean;
}

// Pill-shaped toggle used for filters and pickers. Visual height 36, touch target 44.
export function Chip({ label, selected = false, disabled = false, onPress, single = false }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.chip,
        single && styles.noShrink,
        selected && styles.chipSelected,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <AppText variant="secondary" color={selected ? 'primary800' : 'text'} align="center" numberOfLines={single ? 1 : undefined} style={selected && styles.labelSelected}>
        {label}
      </AppText>
    </Pressable>
  );
}

// Right-aligned wrapping row of chips (first chip on the right).
export function ChipRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

// One line of chips that scrolls sideways (never wraps, never truncates a label), first chip on the right; the selected
// chip is scrolled into view whenever it changes (and on first layout).
export function ChipScroller<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
}) {
  const ref = useRef<ScrollView>(null);
  const [viewport, setViewport] = useState(0);
  const [content, setContent] = useState(0);
  const [frames, setFrames] = useState<Record<string, { x: number; width: number }>>({});
  const frame = frames[value];
  useEffect(() => {
    if (!frame || viewport <= 0) return;
    ref.current?.scrollTo({ x: chipScrollOffset(frame.x, frame.width, viewport, content), animated: true });
  }, [frame, viewport, content]);
  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
      onContentSizeChange={(w) => setContent(w)}
      contentContainerStyle={[styles.scrollRow, viewport > 0 && { minWidth: viewport }]}>
      {options.map((o) => (
        <View
          key={o.value}
          style={styles.noShrink}
          onLayout={(e) => {
            const { x, width } = e.nativeEvent.layout;
            setFrames((prev) => (prev[o.value]?.x === x && prev[o.value]?.width === width ? prev : { ...prev, [o.value]: { x, width } }));
          }}>
          <Chip label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} single />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: space.sm },
  // Right to left like ChipRow; `minWidth` = the viewport so few chips still start on the right.
  scrollRow: { flexDirection: 'row-reverse', flexWrap: 'nowrap', gap: space.sm, paddingVertical: space.xxs },
  noShrink: { flexShrink: 0 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: space.md + space.xxs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary50, borderColor: colors.primary700 },
  labelSelected: { fontWeight: weight.semibold },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
});
