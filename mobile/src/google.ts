import { GoogleSignin } from "@react-native-google-signin/google-signin";
export async function chooseGoogle(clientId: string) {
  try {
    GoogleSignin.configure({ webClientId: clientId });
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut();
    const result = await GoogleSignin.signIn();
    if (result.type === "cancelled") return null;
    const token = result.data.idToken;
    if (!token) throw Error();
    return token;
  } catch {
    throw Error(
      "Google sign-in could not start. Check Google Play services and your connection, or use email.",
    );
  }
}
