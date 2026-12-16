import { useState } from "react";
import { Alert } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { EntryForm, valid } from "../src/EntryForm";
import { day, type Entry } from "../src/finance";
import { Page, T, Btn, muted } from "../src/ui";
import { useNemo } from "../src/store";
export default function Edit() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const { s, update } = useNemo();
  const original = s.entries.find((e) => e.id === id);
  const [x, set] = useState<Entry>(
    () =>
      original || {
        id: randomUUID(),
        kind: kind === "income" ? "income" : "expense",
        date: day(),
        category: kind === "income" ? "Salary" : "Other",
        amount: 0,
        description: "",
        period: "Once",
      },
  );
  function commit(remove = false) {
    const entries = s.entries.filter((e) => e.id !== x.id);
    const profile = { ...s.profile };
    if (id === "primary") {
      const keep = !remove && x.period !== "Once" && x.kind === "income";
      Object.assign(profile, {
        pay: keep ? String(x.amount) : "",
        frequency: keep ? x.period : "",
        source: keep ? x.category : "",
      });
      if (!keep) x.id = randomUUID();
    }
    if (!remove) entries.unshift(x);
    update({ entries, profile }, () => router.back());
  }
  return (
    <Page back>
      <T bold size={30}>
        {original ? "Edit entry" : "New entry"}
      </T>
      <EntryForm x={x} set={set} />
      <T color={muted}>
        Use Once for money received or spent. Other frequencies only update the
        expected monthly income. Enter a valid date and a positive amount with
        up to two decimals.
      </T>
      <Btn title="Save entry" disabled={!valid(x)} on={() => commit()} />
      {original && (
        <Btn
          soft
          title="Remove"
          on={() =>
            Alert.alert("Remove this entry?", original.description, [
              { text: "Cancel" },
              { text: "Remove", onPress: () => commit(true) },
            ])
          }
        />
      )}
    </Page>
  );
}
