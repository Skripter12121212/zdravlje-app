import type { ReactNode } from 'react';
import { useEffect, useId, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, shadeColor } from '@/lib/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function CircularProgress({
  progress,
  size = 96,
  strokeWidth = 10,
  color = colors.primary,
  trackColor = 'rgba(255,255,255,0.08)',
  children,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  children?: ReactNode;
}) {
  const pct = Math.max(0, Math.min(1, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gradientId = `ring-grad-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const [animatedPct] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(animatedPct, {
      toValue: pct,
      duration: 900,
      useNativeDriver: false,
    }).start();
  }, [pct, animatedPct]);

  const dashOffset = animatedPct.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });

  const lightColor = shadeColor(color, 0.4);
  const darkColor = shadeColor(color, -0.3);
  const endAngleRad = ((-90 + pct * 360) * Math.PI) / 180;
  const handleX = size / 2 + radius * Math.cos(endAngleRad);
  const handleY = size / 2 + radius * Math.sin(endAngleRad);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={gradientId} x1="20%" y1="0%" x2="80%" y2="100%">
            <Stop offset="0%" stopColor={lightColor} />
            <Stop offset="100%" stopColor={darkColor} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
        {pct > 0.015 && (
          <>
            <Circle cx={handleX} cy={handleY} r={strokeWidth * 0.62} fill={lightColor} opacity={0.3} />
            <Circle cx={handleX} cy={handleY} r={strokeWidth * 0.34} fill={lightColor} />
          </>
        )}
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
