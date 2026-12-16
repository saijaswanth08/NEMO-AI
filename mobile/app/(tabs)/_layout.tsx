import { Tabs } from "expo-router";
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
  ["chat", "Nemo", MessageCircle],
  ["settings", "Settings", Settings],
] as const;
export default function Nav() {
  return (
    <Tabs
      initialRouteName="home"
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: mint,
        tabBarInactiveTintColor: muted,
        tabBarStyle: { backgroundColor: bg, borderTopColor: "#203237" },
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
