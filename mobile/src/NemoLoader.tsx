import { useEffect } from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, {
  Circle,
  Ellipse,
  Path,
  Defs,
  RadialGradient,
  Stop,
} from "react-native-svg";
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  type SharedValue,
} from "react-native-reanimated";

function Dot({ phase, index }: { phase: SharedValue<number>; index: number }) {
  const style = useAnimatedStyle(() => {
    const pulse = Math.max(
      0,
      Math.sin(phase.value * Math.PI * 6 - index * 0.86),
    );
    return {
      opacity: 0.48 + pulse * 0.52,
      transform: [{ translateY: -4 * pulse }],
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

// One clock drives all layers on the UI thread. The hand pivots at the shoulder.
export function NemoLoader({
  label = "Loading",
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  const phase = useSharedValue(0);
  const size = compact ? 74 : 142;
  useEffect(() => {
    phase.value = withRepeat(
      withTiming(1, {
        duration: 3200,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.System,
      }),
      -1,
      false,
      undefined,
      ReduceMotion.System,
    );
    return () => cancelAnimation(phase);
  }, [phase]);
  const bounce = useAnimatedStyle(() => ({
    transform: [
      { translateY: -size * 0.038 * (1 - Math.cos(phase.value * 6 * Math.PI)) },
      { rotate: 2.5 * Math.sin(phase.value * 6 * Math.PI) + "deg" },
    ],
  }));
  const blink = useAnimatedStyle(() => ({
    transform: [
      { scaleY: Math.min(1, 0.08 + Math.abs(phase.value - 0.69) * 37) },
    ],
  }));
  const wave = useAnimatedStyle(() => ({
    transform: [
      {
        rotate:
          18 *
            Math.sin(phase.value * 12 * Math.PI) *
            Math.max(0, Math.sin(phase.value * 2 * Math.PI)) +
          "deg",
      },
    ],
  }));
  const glow = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.28 * Math.cos(phase.value * 6 * Math.PI),
    transform: [{ scaleX: 0.9 + 0.1 * Math.cos(phase.value * 6 * Math.PI) }],
  }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={styles.wrap}
    >
      <View style={{ width: size, height: size }} pointerEvents="none">
        <Animated.View style={[StyleSheet.absoluteFill, glow]}>
          <Svg width={size} height={size} viewBox="0 0 140 140">
            <Defs>
              <RadialGradient id="pool" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor="#40f6cb" stopOpacity=".8" />
                <Stop offset="1" stopColor="#20e6bd" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Ellipse cx="66" cy="125" rx="52" ry="8" fill="url(#pool)" />
          </Svg>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, bounce]}>
          <Animated.View
            style={[
              {
                position: "absolute",
                left: (size * 68) / 140,
                top: (size * 37) / 140,
                width: (size * 86) / 140,
                height: (size * 86) / 140,
              },
              wave,
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 86 86">
              <Path d="M36 40Q51 6 60 23Q66 36 46 50Z" fill="#42e8c5" />
              <Path
                d="M50 12l2 -7 M58 14l6 -6 M63 19l8 -2"
                stroke="#ffd267"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </Svg>
          </Animated.View>
          <Svg width={size} height={size} viewBox="0 0 140 140">
            <Defs>
              <RadialGradient id="body" cx="46%" cy="39%" rx="57%" ry="64%">
                <Stop offset="0" stopColor="#e0fff0" />
                <Stop offset=".57" stopColor="#9efadd" />
                <Stop offset=".84" stopColor="#37e4bd" />
                <Stop offset="1" stopColor="#079d91" />
              </RadialGradient>
            </Defs>
            <Ellipse cx="42" cy="112" rx="11" ry="9" fill="#15c6a9" />
            <Ellipse cx="88" cy="112" rx="11" ry="9" fill="#15c6a9" />
            <Path d="M23 76Q5 91 17 98Q25 101 32 89" fill="#42e8c5" />
            <Path
              d="M17 77C17 43 39 23 67 23C94 23 115 47 115 77C115 104 96 116 66 116C37 116 17 104 17 77Z"
              fill="url(#body)"
            />
            <Path
              d="M36 45Q41 38 49 36"
              stroke="#f5fff9"
              strokeOpacity=".8"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <Ellipse cx="36" cy="83" rx="9" ry="6" fill="#ffb6af" />
            <Ellipse cx="96" cy="80" rx="9" ry="6" fill="#ffb6af" />
            <Path
              d="M60 79Q66 87 73 78"
              stroke="#412723"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M40 57q2 -4 6 -4 M84 51q5 -1 7 3"
              stroke="#11645e"
              strokeLinecap="round"
              strokeWidth="3"
              fill="none"
            />
          </Svg>
          <Animated.View
            style={[
              {
                position: "absolute",
                top: (size * 55) / 140,
                width: size,
                height: (size * 26) / 140,
              },
              blink,
            ]}
          >
            <Svg width="100%" height="100%" viewBox="0 0 140 26">
              {[46, 86].map((x, i) => (
                <Circle key={x} cx={x} cy={14 - 2 * i} r="8" fill="#211c20" />
              ))}
              <Circle cx="43.5" cy="11" r="3" fill="white" />
              <Circle cx="83.5" cy="9" r="3" fill="white" />
              <Circle cx="49" cy="15" r="1.3" fill="white" />
              <Circle cx="89" cy="13" r="1.3" fill="white" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </View>
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (
          <Dot key={i} phase={phase} index={i} />
        ))}
      </View>
      <Text style={[styles.label, { fontSize: compact ? 14 : 17 }]}>
        {label}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 9, paddingVertical: 5 },
  dots: { flexDirection: "row", gap: 6 },
  dot: { height: 6, width: 6, borderRadius: 3, backgroundColor: "#70f5c7" },
  label: { textAlign: "center", color: "#eafff8", fontWeight: "600" },
});
