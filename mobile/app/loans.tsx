import { Alert, View } from "react-native";
import { Page, Btn, T, Label, muted } from "../src/ui";
import { useNemo } from "../src/store";
import { LoanSummaryCard } from "../src/LoanSummaryCard";
import { batchOf } from "../src/imports";
export default function Loans() {
  const { s, update } = useNemo();
  const loans = s.loans ?? [];
  function remove(batch: string) {
    const linked = s.entries.filter((e) => batchOf(e) === batch);
    const save = (payments: boolean) =>
      update({
        loans: loans.filter((l) => l.batch !== batch),
        ...(payments
          ? { entries: s.entries.filter((e) => batchOf(e) !== batch) }
          : {}),
      });
    Alert.alert(
      "Delete saved loan?",
      linked.length
        ? "Delete the summary and ledger from your account. You can also remove the " +
            linked.length +
            " payments imported with it. This cannot be undone."
        : "This permanently deletes the summary and ledger. Other activity stays unchanged.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete details",
          style: "destructive",
          onPress: () => save(false),
        },
        ...(linked.length
          ? [
              {
                text: "Delete with payments",
                style: "destructive" as const,
                onPress: () => save(true),
              },
            ]
          : []),
      ],
    );
  }
  return (
    <Page back>
      <Label>Account</Label>
      <T bold size={28}>
        Saved loans
      </T>
      <T color={muted}>
        These are snapshots from your statements. Balances reflect the date of
        each statement.
      </T>
      {!loans.length && <T>No saved loans.</T>}
      {loans.map((l, i) => (
        <View key={l.batch} style={{ gap: 10 }}>
          <Label>
            Statement {loans.length - i} ·{" "}
            {l.history.at(-1)?.date ?? l.closed ?? "Summary only"}
          </Label>
          <LoanSummaryCard data={l} saved />
          <Btn soft title="Delete saved loan" on={() => remove(l.batch)} />
        </View>
      ))}
    </Page>
  );
}
