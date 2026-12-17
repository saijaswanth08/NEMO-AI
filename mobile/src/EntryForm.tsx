import { View } from "react-native";
import { Field, Btn, wrap } from "./ui";
import { groups, periods, validDate, type Entry } from "./finance";
export const valid = (x: Entry) =>
  x.amount > 0 &&
  x.amount <= 1e10 &&
  validDate(x.date) &&
  !!x.description.trim() &&
  !!x.category.trim();
export function EntryForm({
  x,
  set,
  statement = false,
}: {
  x: Entry;
  statement?: boolean;
  set: (x: Entry) => void;
}) {
  function edit(p: Partial<Entry>) {
    set({ ...x, ...p });
  }
  return (
    <>
      <View style={wrap}>
        {(["expense", "income"] as const).map((kind) => (
          <Btn
            key={kind}
            soft={kind !== x.kind}
            title={kind === "expense" ? "Expense" : "Income"}
            on={() =>
              edit({
                kind,
                category: kind === "expense" ? "Other" : "Salary",
                period: "Once",
              })
            }
          />
        ))}
      </View>
      <Field
        label="Amount · ₹"
        keyboardType="decimal-pad"
        defaultValue={x.amount ? String(x.amount) : ""}
        onChangeText={(v) =>
          edit({ amount: /^\d+(\.\d{0,2})?$/.test(v) ? Number(v) : 0 })
        }
      />
      <Field
        label="Description"
        maxLength={150}
        value={x.description}
        onChangeText={(description) => edit({ description })}
      />
      <Field
        label={
          x.period === "Once"
            ? "Date · YYYY-MM-DD"
            : "Forecast starts · YYYY-MM-DD"
        }
        value={x.date}
        onChangeText={(date) => edit({ date })}
      />
      {x.kind === "income" && (
        <Field
          label="Source"
          value={x.category}
          maxLength={100}
          onChangeText={(category) => edit({ category })}
        />
      )}
      <View style={wrap}>
        {(x.kind === "expense" ? groups : statement ? [] : periods).map((v) => (
          <Btn
            title={v}
            key={v}
            soft={x.category !== v && x.period !== v}
            on={() =>
              edit(x.kind === "expense" ? { category: v } : { period: v })
            }
          />
        ))}
      </View>
    </>
  );
}
