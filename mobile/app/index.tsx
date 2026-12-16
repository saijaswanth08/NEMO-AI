import { useState } from "react";
import { View } from "react-native";
import { Page, Nemo, T, Label, Btn, Field, muted } from "../src/ui";
import { useNemo } from "../src/store";
export default function Welcome() {
  const [mode, set] = useState("welcome"),
    [email, user] = useState(""),
    [password, pass] = useState("");
  const { login } = useNemo();
  const signup = mode === "signup";
  return (
    <Page>
      <View style={{ alignItems: "center", gap: 18, marginVertical: 25 }}>
        <Label>N E M O / A I</Label>
        <Nemo size={mode === "welcome" ? 204 : 105} />
      </View>
      {mode === "welcome" ? (
        <>
          <T size={40} bold>
            Make every rupee feel accounted for.
          </T>
          <T size={18} color={muted}>
            Meet Nemo. See where your money goes, plan your next paycheck and
            ask about the numbers anytime.
          </T>
          <View style={{ flex: 1 }} />
          <Btn title="Create my account" on={() => set("signup")} />
          <Btn soft title="Sign in" on={() => set("login")} />
        </>
      ) : (
        <>
          <T size={31} bold>
            {signup ? "Let’s get started" : "Welcome back"}
          </T>
          <Field
            label="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={user}
          />
          <Field
            label="Password · 8 characters minimum"
            secureTextEntry
            value={password}
            onChangeText={pass}
            maxLength={128}
          />
          <Btn
            title={signup ? "Create account" : "Sign in"}
            disabled={!email.trim() || password.length < 8}
            on={() => login(email.trim(), password, signup)}
          />
          <Btn
            soft
            title={
              signup ? "Already a member? Sign in" : "Create a new account"
            }
            on={() => set(signup ? "login" : "signup")}
          />
          <T color={muted} size={13}>
            Your profile and transactions are stored on the Nemo server. Chat
            sends financial context to Groq. Voice answers use Groq
            transcription. Use sample data for this prototype.
          </T>
        </>
      )}
    </Page>
  );
}
