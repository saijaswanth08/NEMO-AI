import { useEffect, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { Page, T, Label, Btn, Field, muted, mint } from "../src/ui";
import { useNemo } from "../src/store";
export default function Welcome() {
  const [mode, set] = useState("welcome"),
    [email, user] = useState(""),
    [password, pass] = useState("");
  const { login, googleLogin, googleEnabled } = useNemo();
  const [visible, reveal] = useState(false);
  const [touched, touch] = useState(false);
  const remaining = 8 - password.length;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") reveal(false);
    });
    return () => sub.remove();
  }, []);
  function switchMode(next: string) {
    set(next);
    reveal(false);
    pass("");
    touch(false);
  }
  const google = googleEnabled ? (
    <Btn soft title="Continue with Google" on={googleLogin} />
  ) : null;
  const signup = mode === "signup";
  return (
    <Page>
      <View style={{ alignItems: "center", gap: 18, marginVertical: 25 }}>
        <Label>N E M O / A I</Label>
      </View>
      {mode === "welcome" ? (
        <>
          <View style={{ flex: 1 }} />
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
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={signup ? "new-password" : "current-password"}
            onBlur={() => touch(true)}
            error={
              remaining > 0 && (touched || password.length > 0)
                ? `Password must be at least 8 characters. Add ${remaining} more character${remaining === 1 ? "" : "s"}.`
                : undefined
            }
            trailing={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={visible ? "Hide password" : "Show password"}
                style={{
                  height: 48,
                  width: 48,
                  alignItems: "center",
                  justifyContent: "center",
                }}
                onPress={() => reveal((v) => !v)}
              >
                {visible ? (
                  <EyeOff size={22} color={mint} />
                ) : (
                  <Eye size={22} color={muted} />
                )}
              </Pressable>
            }
            value={password}
            onChangeText={pass}
            maxLength={128}
          />
          <Btn
            title={signup ? "Create account" : "Sign in"}
            disabled={!email.trim() || password.length < 8}
            on={() => login(email.trim(), password, signup)}
          />
          {google && (
            <>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
              >
                <View
                  style={{ height: 1, backgroundColor: "#30414a", flex: 1 }}
                />
                <T size={13} color={muted}>
                  or
                </T>
                <View
                  style={{ height: 1, backgroundColor: "#30414a", flex: 1 }}
                />
              </View>
              {google}
            </>
          )}
          <Btn
            soft
            title={
              signup ? "Already a member? Sign in" : "Create a new account"
            }
            on={() => switchMode(signup ? "login" : "signup")}
          />
          <T color={muted} size={13}>
            Nemo saves your financial activity to your account. Voice and chat
            use external AI services. Use sample data while testing.
          </T>
        </>
      )}
    </Page>
  );
}
