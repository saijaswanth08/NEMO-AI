import savingImage from "../assets/nemo0.png";
import waveImage from "../assets/nemo1.png";
import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  ReduceMotion,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { ChevronLeft } from "lucide-react-native";
import { router } from "expo-router";
export const mint = "#70f5c7",
  muted = "#a1afb9",
  white = "#f6f9fb",
  bg = "#090e12",
  surface = "#151e25",
  gold = "#ffd88b";
export const money = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
} as const;
export const wrap = { ...row, flexWrap: "wrap" } as const;
export function T({
  children,
  size = 15,
  color = white,
  bold = false,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
}) {
  return (
    <Text
      style={{
        fontSize: size,
        color,
        fontWeight: bold ? "700" : "400",
        letterSpacing: size > 24 ? -1 : 0,
        lineHeight: size * 1.35,
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Label({ children }: { children: ReactNode }) {
  return (
    <Text
      style={{
        fontWeight: "700",
        letterSpacing: 1.7,
        fontSize: 11,
        color: mint,
        textTransform: "uppercase",
      }}
    >
      {children}
    </Text>
  );
}
export function Card({
  children,
  glow = false,
}: {
  children: ReactNode;
  glow?: boolean;
}) {
  return (
    <LinearGradient
      colors={glow ? ["#204641", "#15282d", "#151d25"] : ["#18222a", "#131b22"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        padding: 19,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: glow ? "#346258" : "#24313b",
        gap: 12,
      }}
    >
      {children}
    </LinearGradient>
  );
}
export function Btn({
  title,
  on,
  soft = false,
  disabled = false,
  icon,
}: {
  title: string;
  on: () => void;
  soft?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        on();
      }}
      style={({ pressed }) => ({
        ...row,
        justifyContent: "center",
        paddingHorizontal: soft ? 15 : 21,
        paddingVertical: 13,
        minHeight: 46,
        borderRadius: 18,
        backgroundColor: soft ? "#23313a" : mint,
        opacity: disabled ? 0.45 : pressed ? 0.65 : 1,
      })}
    >
      {icon}
      <T bold color={soft ? white : bg}>
        {title}
      </T>
    </Pressable>
  );
}
export function Field({
  label,
  trailing,
  error,
  ...props
}: TextInputProps & { label: string; trailing?: ReactNode; error?: string }) {
  return (
    <View style={{ gap: 7 }}>
      {!!label && (
        <T color={muted} size={13}>
          {label}
        </T>
      )}
      <View style={{ justifyContent: "center" }}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#82919c"
          selectionColor={mint}
          style={{
            fontSize: 17,
            color: white,
            borderRadius: 16,
            padding: 15,
            paddingRight: trailing ? 56 : 15,
            minHeight: 54,
            borderWidth: 1,
            borderColor: error ? "#ff9f96" : "#30414a",
            backgroundColor: "#101920",
          }}
          {...props}
        />
        {trailing && (
          <View style={{ position: "absolute", right: 4 }}>{trailing}</View>
        )}
      </View>
      {error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{ color: "#ffada5", fontSize: 14 }}
        >
          {error}
        </Text>
      )}
    </View>
  );
}
export function Bar({ ratio }: { ratio: number }) {
  return (
    <View
      style={{
        height: 7,
        borderRadius: 10,
        backgroundColor: "#314149",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 7,
          borderRadius: 10,
          backgroundColor: ratio > 1 ? gold : mint,
          width: (Math.min(1, Math.max(0, ratio)) * 100 + "%") as `${number}%`,
        }}
      />
    </View>
  );
}
export function Nemo({
  size = 72,
  saving = false,
  busy = false,
}: {
  size?: number;
  saving?: boolean;
  busy?: boolean;
}) {
  const [peek, pose] = useState(false);
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(
      withTiming(busy ? -9 : -5, {
        duration: busy ? 420 : 1650,
        reduceMotion: ReduceMotion.System,
      }),
      -1,
      true,
    );
    return () => cancelAnimation(y);
  }, [busy, y]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { rotate: y.value * 0.4 + "deg" }],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Change Nemo pose"
      onPress={() => {
        pose(!peek);
        void Haptics.selectionAsync().catch(() => {});
      }}
    >
      <Animated.Image
        accessible
        accessibilityLabel={
          saving !== peek ? "Nemo holding savings" : "Nemo waving"
        }
        source={saving !== peek ? savingImage : waveImage}
        resizeMode="cover"
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 3,
            borderColor: "#60cfb9",
          },
          motion,
        ]}
      />
    </Pressable>
  );
}
export function Page({
  children,
  back = false,
  footer,
  bottom = false,
  loading = false,
}: {
  children: ReactNode;
  back?: boolean;
  footer?: ReactNode;
  bottom?: boolean;
  loading?: boolean;
}) {
  const scroll = useRef<ScrollView>(null);
  return (
    <LinearGradient
      colors={["#102825", bg, bg]}
      locations={[0, 0.36, 1]}
      style={{ flex: 1 }}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          {back && (
            <Pressable
              accessibilityLabel="Back"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/home")
              }
              style={{ padding: 14, alignSelf: "flex-start" }}
            >
              <ChevronLeft color={white} />
            </Pressable>
          )}
          <ScrollView
            ref={scroll}
            onContentSizeChange={() => {
              if (bottom) scroll.current?.scrollToEnd({ animated: true });
            }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              flexGrow: 1,
              padding: 21,
              paddingBottom: 35,
              width: "100%",
              maxWidth: 600,
              alignSelf: "center",
            }}
          >
            <Animated.View
              entering={FadeInDown.duration(320)}
              style={{ gap: 17, flexGrow: 1 }}
            >
              {children}
            </Animated.View>
          </ScrollView>
          {footer}
          {loading && <ActivityIndicator color={mint} />}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
export function ConnectionStatus() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ alignItems: "center", gap: 14, padding: 22 }}
    >
      <Nemo busy size={92} />
      <T size={20} bold>
        {slow ? "Nemo is waking up…" : "Connecting to Nemo…"}
      </T>
      {slow && (
        <T color={muted}>
          After a quiet spell, the server can take about a minute to wake up.
          Your answers are still here.
        </T>
      )}
      <ActivityIndicator color={mint} />
    </View>
  );
}
export function Skeleton() {
  return (
    <Page>
      <ConnectionStatus />
      {[140, 85, 85].map((height, i) => (
        <View
          key={i}
          style={{ height, backgroundColor: surface, borderRadius: 22 }}
        />
      ))}
    </Page>
  );
}
