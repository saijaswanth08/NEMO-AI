import { useState } from "react";
import { Modal, Pressable, View, StyleSheet } from "react-native";
import {
  BottomTabBar,
  type BottomTabBarProps,
} from "@react-navigation/bottom-tabs";
import { NemoFace } from "../../src/Nemo";
import { T, row } from "../../src/ui";
import { Tabs, router } from "expo-router";
import {
  House,
  Wallet,
  ChartPie,
  MessageCircle,
  Settings,
} from "lucide-react-native";
import { mint, muted, bg } from "../../src/ui";
const items = [
  ["home", "Home", House],
  ["ledger", "Activity", Wallet],
  ["plan", "Plan", ChartPie],
] as const;
export default function Nav() {
  return (
    <Tabs
      initialRouteName="home"
      tabBar={(props) => <MenuBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: mint,
        tabBarInactiveTintColor: muted,
        tabBarStyle: {
          paddingRight: 80,
          backgroundColor: bg,
          borderTopColor: "#203237",
        },
        sceneStyle: { backgroundColor: bg },
      }}
    >
      {items.map(([name, title, Icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color }) => <Icon size={22} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
function MenuBar(props: BottomTabBarProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const bottom = props.insets.bottom + 4;
  const trigger = (
    <Pressable
      accessibilityLabel={open ? "Close Nemo menu" : "Open Nemo menu"}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)}
      style={({ pressed }) => ({
        position: "absolute",
        right: 14,
        bottom,
        width: 58,
        height: 58,
        borderRadius: 29,
        backgroundColor: "#153834",
        borderWidth: 1,
        borderColor: mint,
        alignItems: "center",
        justifyContent: "center",
        elevation: 6,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <NemoFace size={49} happy={open} />
    </Pressable>
  );
  return (
    <View pointerEvents="box-none" style={{ paddingTop: 16, marginTop: -16 }}>
      <BottomTabBar {...props} />
      {!open && trigger}
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <View style={{ flex: 1 }}>
          <Pressable
            style={[StyleSheet.absoluteFill, { backgroundColor: "#030b1099" }]}
            onPress={close}
            accessibilityLabel="Dismiss menu"
          />
          <View
            style={{
              position: "absolute",
              bottom: bottom + 4,
              right: 86,
              backgroundColor: "#f5fffb",
              borderRadius: 19,
              borderBottomRightRadius: 5,
              paddingHorizontal: 16,
              maxWidth: "70%",
            }}
          >
            {(
              [
                ["Ask Nemo", "/chat", MessageCircle],
                ["Settings", "/settings", Settings],
              ] as const
            ).map(([title, path, Icon]) => (
              <Pressable
                key={path}
                accessibilityRole="button"
                onPress={() => {
                  close();
                  router.push(path);
                }}
                style={({ pressed }) => ({
                  ...row,
                  minHeight: 52,
                  paddingRight: 12,
                  opacity: pressed ? 0.55 : 1,
                  borderTopWidth: path === "/settings" ? 1 : 0,
                  borderColor: "#cde3dc",
                })}
              >
                <Icon color="#126b59" size={20} />
                <T bold color={bg}>
                  {title}
                </T>
              </Pressable>
            ))}
          </View>
          {trigger}
        </View>
      </Modal>
    </View>
  );
}
