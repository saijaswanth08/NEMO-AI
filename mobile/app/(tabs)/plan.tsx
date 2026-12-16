import { useState } from "react";
import { View } from "react-native";
import { randomUUID } from "expo-crypto";
import { useNemo } from "../../src/store";
import { groups, report, type Goal } from "../../src/finance";
import {
  T,
  Label,
  Card,
  Page,
  Bar,
  Field,
  Btn,
  money,
  muted,
  wrap,
  Nemo,
} from "../../src/ui";
const empty = { id: "", name: "", target: 0, saved: 0 };
export default function Plan() {
  const { s, update } = useNemo(),
    r = report(s);
  const [cat, choose] = useState("Monthly"),
    [value, set] = useState(""),
    [goal, edit] = useState<Goal>(empty),
    [show, toggle] = useState(false);
  function budget(remove = false) {
    const limits = { ...s.limits };
    if (remove) delete limits[cat];
    else limits[cat] = Number(value);
    update({ limits }, () => {
      set("");
      toggle(false);
    });
  }
  function save() {
    const goals = s.goals.filter((g) => g.id !== goal.id);
    update(
      { goals: [{ ...goal, id: goal.id || randomUUID() }, ...goals] },
      () => edit(empty),
    );
  }
  return (
    <Page>
      <Label>Monthly limits & savings</Label>
      <T size={32} bold>
        Your plan
      </T>
      {Object.entries(s.limits).map(([k, max]) => {
        const spent =
          k === "Monthly"
            ? r.spent
            : r.breakdown.find((x) => x.category === k)?.total || 0;
        return (
          <Card key={k} glow={k === "Monthly"}>
            <T bold>
              {k} · {money(max)}
            </T>
            <Bar ratio={spent / max} />
            <T>
              {money(spent)} spent · {money(Math.abs(max - spent))}{" "}
              {spent > max ? "over" : "left"}
            </T>
          </Card>
        );
      })}
      <Btn
        soft
        title={show ? "Close budget editor" : "Set or change a budget"}
        on={() => toggle(!show)}
      />
      {show && (
        <Card>
          <View style={wrap}>
            {["Monthly", ...groups].map((k) => (
              <Btn
                key={k}
                soft={k !== cat}
                title={k}
                on={() => {
                  choose(k);
                  set(String(s.limits[k] || ""));
                }}
              />
            ))}
          </View>
          <Field
            label={cat + " limit · ₹"}
            keyboardType="decimal-pad"
            value={value}
            onChangeText={set}
          />
          <Btn
            title="Save limit"
            disabled={!(Number(value) > 0 && Number(value) <= 1e10)}
            on={() => budget()}
          />
          {!!s.limits[cat] && (
            <Btn soft title="Remove limit" on={() => budget(true)} />
          )}
        </Card>
      )}
      <Label>Savings goals</Label>
      {!s.goals.length && (
        <T color={muted}>
          {s.profile.goal || "Choose something worth saving for."} Set a target
          and update your progress here.
        </T>
      )}
      {s.goals.map((g) => (
        <Card key={g.id}>
          {g.saved >= g.target && (
            <>
              <Nemo saving />
              <T bold>Goal reached!</T>
            </>
          )}
          <T bold size={20}>
            {g.name}
          </T>
          <Bar ratio={Math.min(1, g.saved / g.target)} />
          <T>
            {money(g.saved)} of {money(g.target)}
          </T>
          <Btn soft title="Update progress" on={() => edit(g)} />
        </Card>
      ))}
      <Card key={goal.id}>
        <Field
          label="Goal"
          value={goal.name}
          onChangeText={(name) => edit({ ...goal, name })}
          maxLength={100}
        />
        {(["target", "saved"] as const).map((k) => (
          <Field
            key={k}
            keyboardType="decimal-pad"
            label={k === "saved" ? "Already saved · ₹" : "Target · ₹"}
            defaultValue={String(goal[k] || "")}
            onChangeText={(v) => edit({ ...goal, [k]: Number(v) })}
          />
        ))}
        <Btn
          title={goal.id ? "Save progress" : "Create goal"}
          disabled={
            !goal.name.trim() ||
            !(
              goal.target > 0 &&
              goal.saved >= 0 &&
              goal.target <= 1e10 &&
              goal.saved <= 1e10
            )
          }
          on={save}
        />
        {!!goal.id && <Btn soft title="Cancel" on={() => edit(empty)} />}
      </Card>
    </Page>
  );
}
