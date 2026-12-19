import { View } from "react-native";
import { useState } from "react";
import { imports } from "../../src/imports";
import { router } from "expo-router";
import { useNemo } from "../../src/store";
import { groups, report } from "../../src/finance";
import {
  Page,
  T,
  Btn,
  Card,
  Label,
  Nemo,
  money,
  Bar,
  mint,
  muted,
  gold,
  row,
  wrap,
} from "../../src/ui";
import { Activity } from "../../src/Activity";
export default function Home() {
  const { s } = useNemo();
  const info = imports(s.entries);
  return <Dashboard key={info.latest ?? "initial"} info={info} />;
}
function Dashboard({ info }: { info: ReturnType<typeof imports> }) {
  const [all, showAll] = useState(info.all);
  const { s } = useNemo(),
    r = report(s, all ? "" : undefined),
    top = r.breakdown[0],
    left = all ? null : r.budgetLeft;
  const today = new Date(),
    days =
      new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() -
      today.getDate() +
      1;
  const estimate = groups.reduce((n, g) => n + Number(s.profile[g] || 0), 0);
  const recent = s.entries
    .filter((x) => x.period === "Once" && x.date.startsWith(r.month))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  return (
    <Page>
      <View style={row}>
        <View style={{ flex: 1, gap: 5 }}>
          <Label>
            {all
              ? "All dates"
              : today.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
          </Label>
          <T size={28} bold>
            Hi, {s.profile.name}
          </T>
        </View>
        <Nemo saving={s.goals.some((g) => g.saved >= g.target)} />
      </View>
      <View style={wrap}>
        <Btn title="Monthly" soft={all} on={() => showAll(false)} />
        <Btn title="All time" soft={!all} on={() => showAll(true)} />
      </View>
      <Card glow>
        <Label>
          {all ? "Recorded net · all time" : "Recorded net · this month"}
        </Label>
        <T size={38} bold>
          {money(r.recordedNet)}
        </T>
        <View style={{ ...row, justifyContent: "space-between" }}>
          <View>
            <T color={muted} size={13}>
              Received
            </T>
            <T size={19} bold color={mint}>
              {money(r.received)}
            </T>
          </View>
          <View>
            <T color={muted} size={13}>
              Spent
            </T>
            <T size={19} bold>
              {money(r.spent)}
            </T>
          </View>
        </View>
        {left !== null ? (
          <>
            <Bar ratio={r.spent / s.limits.Monthly} />
            <T color={left < 0 ? gold : mint}>
              {money(Math.abs(left))}{" "}
              {left < 0 ? "over budget" : "remaining in budget"}
            </T>
          </>
        ) : (
          !all && (
            <Btn
              soft
              title="Set a monthly budget"
              on={() => router.push("/plan")}
            />
          )
        )}
      </Card>
      {all &&
        info.cards.map((c) => {
          const loan = s.loans?.find((l) => l.batch === c.batch);
          return (
            <Card key={c.batch}>
              <Label>
                {c.batch === "legacy"
                  ? "Earlier loan payments and fees"
                  : c.loan
                    ? "Latest loan statement"
                    : "Latest bank statement"}
              </Label>
              <T bold size={18}>
                {c.count} {c.count === 1 ? "transaction" : "transactions"} ·{" "}
                {money(c.spent)} out
              </T>
              {(!c.loan || !!c.received) && <T>{money(c.received)} in</T>}
              <T color={muted}>
                {c.start}
                {c.end !== c.start ? " – " + c.end : ""}
              </T>
              {loan && (
                <>
                  {!!loan.status && (
                    <T color={mint}>
                      {loan.status}
                      {loan.closed ? " · " + loan.closed : ""}
                    </T>
                  )}
                  {loan.original !== undefined && (
                    <T>Original loan · {money(loan.original)}</T>
                  )}
                  {loan.reported !== undefined && (
                    <T>Repaid per statement · {money(loan.reported)}</T>
                  )}
                  {loan.emi !== undefined && (
                    <T>Regular EMI · {money(loan.emi)}</T>
                  )}
                  {loan.outstanding !== undefined && (
                    <T>Outstanding · {money(loan.outstanding)}</T>
                  )}
                </>
              )}
              <T size={13} color={muted}>
                Saved transactions are already included in the totals above.
              </T>
            </Card>
          );
        })}
      <View style={wrap}>
        {!!s.loans?.length && (
          <Btn
            soft
            title={"Saved loans · " + s.loans.length}
            on={() => router.push("/loans")}
          />
        )}
        <Btn title="+ Add entry" on={() => router.push("/entry")} />
        <Btn soft title="Ask Nemo  ↗" on={() => router.push("/chat")} />
      </View>
      <Card>
        <Label>From Nemo</Label>
        <T size={18} bold>
          {left !== null && left > 0
            ? money(Math.floor(left / days)) +
              " a day for the next " +
              days +
              " days"
            : top.total
              ? top.category + " leads your spending"
              : recent.length
                ? "Income recorded"
                : "Start with your last purchase"}
        </T>
        <T color={muted}>
          {left !== null && left > 0
            ? "That splits your remaining monthly budget evenly, before any upcoming bills."
            : top.total
              ? money(top.total) +
                (all ? " recorded across all dates." : " recorded this month.")
              : recent.length
                ? "No expenses in this period."
                : "Log an expense or import a statement to see your spending patterns."}
        </T>
        {!recent.length && (
          <Btn
            soft
            title="Review a statement"
            on={() => router.push("/statement")}
          />
        )}
        {r.breakdown
          .filter((x) => x.total)
          .slice(0, 3)
          .map((x) => (
            <View key={x.category} style={{ gap: 7 }}>
              <T>
                {x.category} {money(x.total)}
              </T>
              <Bar ratio={x.total / r.spent} />
            </View>
          ))}
      </Card>
      {!all && (
        <Card>
          <Label>Monthly estimates</Label>
          <T>Expected income {money(r.expected)}</T>
          <T>Usual spending {money(estimate)}</T>
          <T color={muted} size={13}>
            From your profile and recurring pay. Excluded from recorded net.
          </T>
        </Card>
      )}
      {recent.length > 0 && (
        <>
          <Label>Latest activity</Label>
          {recent.map((x) => (
            <Activity key={x.id} x={x} />
          ))}
        </>
      )}
    </Page>
  );
}
