import { useEffect, useRef } from "react";
import { View } from "react-native";
import { File } from "expo-file-system";
import { WebView } from "react-native-webview";
import html from "./pdf.generated";
const source = { html };
export function LocalReader({
  uri,
  done,
  fail,
  progress,
}: {
  uri: string;
  done: (text: string) => void;
  fail: (msg: string) => void;
  progress: (msg: string) => void;
}) {
  const web = useRef<WebView>(null);
  const pages = useRef<string[]>([]);
  const finished = useRef(false);
  const message =
    "Couldn’t read this PDF. Try an unlocked text statement or enter transactions manually.";
  function error(reason = message) {
    if (!finished.current) {
      finished.current = true;
      fail(reason);
    }
  }
  useEffect(() => {
    const slow = setTimeout(
      () => progress("Still reading locally. Large files can take longer."),
      4700,
    );
    const timeout = setTimeout(() => error(), 30000);
    return () => {
      clearTimeout(slow);
      clearTimeout(timeout);
    };
  }, []);
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
    >
      <WebView
        ref={web}
        source={source}
        originWhitelist={["*"]}
        onShouldStartLoadWithRequest={(r) => r.url === "about:blank"}
        allowFileAccess={false}
        domStorageEnabled={false}
        javaScriptCanOpenWindowsAutomatically={false}
        onError={() => error()}
        onRenderProcessGone={() => error()}
        onMessage={async (event) => {
          try {
            if (finished.current) return;
            const msg = JSON.parse(event.nativeEvent.data);
            if (msg.ready) {
              const file = new File(uri);
              if (file.size > 6 * 1024 * 1024)
                return error("Select a PDF under 6 MB.");
              const data = await file.base64();
              if (!/^[A-Za-z0-9+/]+=*$/.test(data)) return error();
              for (let i = 0; i < data.length; i += 196608) {
                web.current?.injectJavaScript(
                  "window.chunks=(window.chunks||'')+'" +
                    data.slice(i, i + 196608) +
                    "';true;",
                );
              }
              web.current?.injectJavaScript(
                "window.readStatement(window.chunks);window.chunks='';true;",
              );
            } else if (msg.error) error(msg.error);
            else if (
              msg.page === pages.current.length + 1 &&
              msg.total <= 30 &&
              typeof msg.text === "string"
            ) {
              pages.current.push(msg.text);
              if (msg.page === msg.total) {
                done(pages.current.join("\n"));
                finished.current = true;
              } else progress("Reading page " + msg.page + " of " + msg.total);
            } else error();
          } catch {
            error();
          }
        }}
      />
    </View>
  );
}
