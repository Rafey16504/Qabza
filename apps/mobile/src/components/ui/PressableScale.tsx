import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { motion } from '@/theme';

interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  /** The visible surface (background, border, padding). */
  style?: StyleProp<ViewStyle>;
  /** Layout of the touch area in its parent (e.g. `flex: 1` in a row). */
  layoutStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * A Pressable that sinks slightly on press-in (feedback before the tap completes) and dims when disabled.
 * Reduced motion keeps the dim and drops the scale.
 */
export function PressableScale({
  style,
  layoutStyle,
  children,
  disabled,
  onPressIn,
  onPressOut,
  ...props
}: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const sink = pressed && !reduced;
  return (
    <Pressable
      {...props}
      disabled={disabled}
      pressRetentionOffset={16}
      style={layoutStyle}
      onPressIn={(event) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setPressed(false);
        onPressOut?.(event);
      }}
    >
      <Animated.View
        style={[
          style,
          {
            transform: [{ scale: sink ? motion.pressScale : 1 }],
            opacity: disabled === true ? 0.5 : pressed ? 0.85 : 1,
            transitionProperty: ['transform', 'opacity'],
            transitionDuration: motion.press,
            transitionTimingFunction: 'ease-out',
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
