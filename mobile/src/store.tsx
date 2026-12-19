import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import { Alert, View, AppState } from "react-native";
import * as Secure from "expo-secure-store";
import { imports, type Snapshot } from "./imports";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { api, ApiError, warmServer } from "./api";
import { initial, type State } from "./finance";
import { chooseGoogle } from "./google";
import { checkLimit, sync } from "./reminders";
import { Page, T, Btn, ConnectionStatus } from "./ui";
type Workspace = {
  googleLinked?: boolean;
  state: State;
  email: string;
  rev: number;
};
export function problem(e: unknown) {
  Alert.alert("Nemo", e instanceof Error ? e.message : "Please try again.");
}
const Context = createContext<ReturnType<typeof useSession> | null>(null);
export function useNemo() {
  return useContext(Context)!;
}
function useSession() {
  // Public OAuth audience, available before the free server wakes up.
  const [googleClient, configureGoogle] = useState(
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "",
  );
  const [w, set] = useState<Workspace>({ email: "", state: initial, rev: 0 }),
    [token, key] = useState(""),
    [busy, wait] = useState(""),
    [opening, open] = useState(true),
    [failed, fail] = useState(false);
  const latest = useRef(w);
  latest.current = w;
  const lock = useRef(false);
  async function work(job: () => Promise<void>, label = "Saving changes…") {
    if (lock.current) return;
    lock.current = true;
    wait(label);
    try {
      await job();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && token) await clear();
      if (e instanceof ApiError && [0, 502, 503, 504].includes(e.status)) {
        Alert.alert("Connection interrupted", e.message, [
          { text: "Close" },
          { text: "Retry", onPress: () => void work(job, label) },
        ]);
      } else problem(e);
    } finally {
      lock.current = false;
      wait("");
    }
  }
  async function load(t: string, created?: Workspace) {
    const next = created ?? (await api<Workspace>("/me", t));
    await Secure.setItemAsync("session", t);

    // Migrate the last 1.3.3 device summary only for its original account.
    if (imports(next.state.entries).cards.some((c) => c.loan)) {
      try {
        const cached = JSON.parse(
          (await Secure.getItemAsync("latestLoan")) ?? "null",
        );
        if (
          cached?.email === next.email &&
          cached.info?.batch &&
          next.state.entries.some((e) =>
            e.id.startsWith(cached.info.batch + "."),
          )
        ) {
          if (!next.state.loans?.some((l) => l.batch === cached.info.batch)) {
            const record: Snapshot = {
              ...cached.info,
              history: [],
              skipped: 0,
            };
            const state = {
              ...next.state,
              loans: [record, ...(next.state.loans ?? [])],
            };
            const result = await api<{ rev: number; loanRecords?: boolean }>(
              "/me",
              t,
              { state, rev: next.rev },
              "PUT",
            );
            next.rev = result.rev;
            if (!result.loanRecords) throw Error();
            next.state = state;
          }
          await Secure.deleteItemAsync("latestLoan");
        }
      } catch {
        Alert.alert(
          "Earlier loan details",
          "Could not sync the previous device summary. Reopen Nemo before signing out to retry.",
        );
      }
    }
    set(next);
    key(t);
    if (Object.values(next.state.prefs).some(Boolean))
      void sync(next.state.prefs).catch(problem);
  }
  async function restore() {
    open(true);
    fail(false);
    try {
      const t = await Secure.getItemAsync("session");
      if (t) await load(t);
      else warmServer();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await clear();
      else fail(true);
    } finally {
      open(false);
    }
  }
  useEffect(() => {
    void restore();
    function getConfig() {
      void api<{ clientId: string | null }>("/google/config")
        .then(({ clientId }) => {
          if (clientId) configureGoogle(clientId);
        })
        .catch(() => {});
    }
    getConfig();
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        warmServer();
        getConfig();
      }
    });
    return () => listener.remove();
  }, []);
  async function clear() {
    await Secure.deleteItemAsync("latestLoan").catch(() => {});
    await Secure.deleteItemAsync("session");
    await sync({}).catch(() => {});
    key("");
    set({ state: initial, email: "", rev: 0 });
    fail(false);
  }
  async function save(patch: Partial<State>) {
    const w = latest.current;
    const state = { ...w.state, ...patch };
    const { rev, loanRecords } = await api<{
      rev: number;
      loanRecords?: boolean;
    }>("/me", token, { state, rev: w.rev }, "PUT");
    if (patch.loans && !loanRecords)
      throw Error(
        "Loan sync unavailable. Reopen Nemo to check saved payments.",
      );
    latest.current = { ...w, state, rev };
    set(latest.current);
    void checkLimit(w.state, state).catch(problem);
  }
  function update(patch: Partial<State>, done?: () => void) {
    void work(async () => {
      await save(patch);
      done?.();
    });
  }
  return {
    s: w.state,
    email: w.email,
    token,
    busy,
    work,
    update,
    save,
    opening,
    failed,
    restore,
    clear,
    googleEnabled: !!googleClient,
    googleLinked: w.googleLinked,
    googleLogin: () =>
      work(
        async () => {
          const idToken = await chooseGoogle(googleClient);
          if (!idToken) return;
          if (token) {
            await api("/google/link", token, { idToken });
            latest.current = { ...latest.current, googleLinked: true };
            set(latest.current);
            Alert.alert(
              "Google connected",
              "Next time, choose Continue with Google.",
            );
          } else {
            const auth = await api<{ token: string }>("/google", "", {
              idToken,
            });
            await load(auth.token);
          }
        },
        token ? "Connecting Google…" : "Signing in with Google…",
      ),
    login: (email: string, password: string, signup: boolean) =>
      work(
        async () => {
          const auth = await api<{ token: string }>(
            signup ? "/signup" : "/login",
            "",
            { email, password },
          );
          // Only a successful /signup guarantees a fresh revision-zero workspace.
          await load(
            auth.token,
            signup
              ? {
                  googleLinked: false,
                  email: email.trim().toLowerCase(),
                  state: initial,
                  rev: 0,
                }
              : undefined,
          );
        },
        signup ? "Creating your account…" : "Signing in…",
      ),
    logout: (remove = false) =>
      work(
        async () => {
          await api(
            remove ? "/me" : "/logout",
            token,
            remove ? undefined : {},
            remove ? "DELETE" : "POST",
          );
          await clear();
        },
        remove ? "Deleting your account…" : "Signing out…",
      ),
  };
}
export function Provider({ children }: { children: ReactNode }) {
  const value = useSession();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (value.token && value.s.ready && response) {
      const name = response.notification.request.content.data.screen;
      router.push(name === "plan" ? "/plan" : "/ledger");
      void Notifications.clearLastNotificationResponseAsync();
    }
  }, [response, value.token, value.s.ready]);
  if (value.opening)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#090e12",
          justifyContent: "center",
        }}
      >
        <ConnectionStatus />
      </View>
    );
  if (value.failed)
    return (
      <Page>
        <T size={26} bold>
          Couldn’t open your workspace
        </T>
        <T>
          Check your connection and server address. Your saved session is still
          here.
        </T>
        <Btn title="Retry" on={value.restore} />
        <Btn soft title="Forget session" on={value.clear} />
      </Page>
    );
  return (
    <Context.Provider value={value}>
      {children}
      {!!value.busy && (
        <View
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "#070f14f5",
            justifyContent: "center",
          }}
        >
          <ConnectionStatus label={value.busy} />
        </View>
      )}
    </Context.Provider>
  );
}
