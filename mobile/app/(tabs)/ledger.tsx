import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useNemo } from "../../src/store";
import { day, groups, sum } from "../../src/finance";
import { Activity } from "../../src/Activity";
import { batchOf, imports } from "../../src/imports";
import { T, Label, Page, Btn, Field, wrap, money, muted } from "../../src/ui";
export default function Ledger() {
  const { s } = useNemo();
  const info = imports(s.entries);
  return <Entries key={info.latest ?? "initial"} info={info} />;
}
function Entries({ info }: { info: ReturnType<typeof imports> }) {
  const { s } = useNemo(),
    [month, set] = useState(info.all ? "" : day().slice(0, 7)),
    [limit, more] = useState(30),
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
    .sort(
      (a, b) =>
        (!month && info.latest
          ? Number(batchOf(b) === info.latest) -
            Number(batchOf(a) === info.latest)
          : 0) || b.date.localeCompare(a.date),
    );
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
      <View style={wrap}>
        <Btn
          soft={!!month || filter !== "All"}
          title="All time"
          on={() => {
            set("");
            choose("All");
            toggle(false);
          }}
        />
        <Btn
          soft={month !== day().slice(0, 7) || filter !== "All"}
          title="Monthly"
          on={() => {
            set(day().slice(0, 7));
            choose("All");
            toggle(false);
          }}
        />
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
        <>
          {!month && filter === "All" && info.latest && (
            <Label>Latest import first · {info.cards[0].count} entries</Label>
          )}
          {rows.slice(0, limit).map((x, i) => (
            <View key={x.id}>
              {!month &&
                filter === "All" &&
                info.latest &&
                i === info.cards[0].count && <Label>Other activity</Label>}
              <Activity x={x} />
            </View>
          ))}
          {rows.length > limit && (
            <Btn soft title="Show more" on={() => more(limit + 30)} />
          )}
        </>
      ) : (
        <T color={muted}>No entries here yet. Add one or change the filters.</T>
      )}
    </Page>
  );
}
