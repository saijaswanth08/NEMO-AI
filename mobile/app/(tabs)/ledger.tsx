import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useNemo } from "../../src/store";
import { day, groups, sum } from "../../src/finance";
import { Activity } from "../../src/Activity";
import { T, Label, Page, Btn, Field, wrap, money, muted } from "../../src/ui";
export default function Ledger() {
  const { s } = useNemo(),
    [month, set] = useState(day().slice(0, 7)),
    [filter, choose] = useState("All"),
    [show, toggle] = useState(false);
  const rows = s.entries
    .filter((x) =>
      filter === "Forecast"
        ? x.period !== "Once"
        : x.period === "Once" &&
          x.date.startsWith(month) &&
          (filter === "All" ||
            (filter === "Income"
              ? x.kind === "income"
              : x.kind === "expense" && filter === x.category)),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Page>
      <Label>Money in & out</Label>
      <T bold size={32}>
        Activity
      </T>
      <View style={wrap}>
        <Btn title="+ Expense" on={() => router.push("/entry")} />
        <Btn
          soft
          title="+ Income"
          on={() => router.push("/entry?kind=income")}
        />
        <Btn soft title="Import PDF" on={() => router.push("/statement")} />
      </View>
      <Btn
        soft
        title={
          show
            ? "Close filters"
            : filter +
              "   /   " +
              (filter === "Forecast" ? "Recurring" : month || "All dates") +
              "   ▾"
        }
        on={() => toggle(!show)}
      />
      {show && (
        <>
          <Field
            label="YYYY-MM · clear for all dates"
            value={month}
            onChangeText={set}
          />
          <View style={wrap}>
            {["All", "Income", "Forecast", ...groups].map((v) => (
              <Btn key={v} title={v} soft={v !== filter} on={() => choose(v)} />
            ))}
          </View>
        </>
      )}
      {filter !== "Forecast" && (
        <T color={muted}>
          In {money(sum(rows.filter((x) => x.kind === "income")))} / Out{" "}
          {money(sum(rows.filter((x) => x.kind === "expense")))}
        </T>
      )}
      {rows.length ? (
        rows.map((x) => <Activity key={x.id} x={x} />)
      ) : (
        <T color={muted}>No entries here yet. Add one or change the filters.</T>
      )}
    </Page>
  );
}
