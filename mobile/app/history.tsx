import { Alert } from "react-native";
import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import { Page, T, Btn, Card, muted } from "../src/ui";
import { useNemo } from "../src/store";
export default function History() {
  const { s, update } = useNemo();
  function open(id: string) {
    router.replace({ pathname: "/chat", params: { id } });
  }
  return (
    <Page back>
      <T size={30} bold>
        Conversations
      </T>
      <Btn title="+ New conversation" on={() => open(randomUUID())} />
      {!s.threads.length && (
        <T color={muted}>Your conversations will appear here.</T>
      )}
      {s.threads.map((t) => (
        <Card key={t.id}>
          <T bold>{t.messages[0]?.content}</T>
          <Btn title="Continue" on={() => open(t.id)} />
          <Btn
            soft
            title="Delete"
            on={() =>
              Alert.alert("Delete this conversation?", undefined, [
                { text: "Cancel" },
                {
                  text: "Delete",
                  onPress: () =>
                    update({ threads: s.threads.filter((x) => x.id !== t.id) }),
                },
              ])
            }
          />
        </Card>
      ))}
    </Page>
  );
}
