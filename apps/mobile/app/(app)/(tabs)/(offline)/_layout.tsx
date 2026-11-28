import { Stack } from "expo-router";

export default function OfflineLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="albums/[id]" />
      <Stack.Screen name="artists/[id]" />
      <Stack.Screen name="playlists/[id]/index" />
      <Stack.Screen name="settings/index" />
      <Stack.Screen name="settings/[section]" />
      <Stack.Screen name="download-settings" />
      <Stack.Screen name="downloaded-storage" />
      <Stack.Screen name="downloaded-songs" />
      <Stack.Screen name="offline-downloads" />
    </Stack>
  );
}
