import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react-native";
import { T, mint, muted, white, row, money } from "./ui";
import type { Entry } from "./finance";
export function Activity({ x }: { x: Entry }) {
  const income = x.kind === "income",
    Icon = income ? ArrowDownLeft : ArrowUpRight;
  return (
    <Pressable
      accessibilityRole="button"
      style={{ ...row, paddingVertical: 10 }}
      onPress={() => router.push({ pathname: "/entry", params: { id: x.id } })}
    >
      <View
        style={{
          borderRadius: 16,
          padding: 10,
          backgroundColor: income ? "#154437" : "#293544",
        }}
      >
        <Icon size={20} color={income ? mint : white} />
      </View>
      <View style={{ flex: 1 }}>
        <T bold>{x.description}</T>
        <T color={muted} size={12}>
          {x.category} · {x.period === "Once" ? x.date : x.period + " forecast"}
        </T>
      </View>
      <T bold color={income ? mint : white}>
        {income ? "+" : "−"}
        {money(x.amount)}
      </T>
    </Pressable>
  );
}
