import React from "react";
import { StatusBar } from "react-native";
import * as Notifications from "expo-notifications";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Access from "../features/account/Access";
import {
  useFonts,
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
} from "@expo-google-fonts/be-vietnam-pro";
import { bg } from "../ui";
import Home from "./Home";
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
const fonts = {
  regular: BeVietnamPro_400Regular,
  medium: BeVietnamPro_500Medium,
  bold: BeVietnamPro_600SemiBold,
  heavy: BeVietnamPro_700Bold,
};
export default function App() {
  const [loaded, error] = useFonts(fonts);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
        <StatusBar barStyle="light-content" />
        {(loaded || error) && (
          <Access>
            {(user, logout) => <Home user={user} logout={logout} />}
          </Access>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
