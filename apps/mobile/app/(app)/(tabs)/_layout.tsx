import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { Tabs, useSegments } from "expo-router";
import Download from "lucide-react-native/dist/esm/icons/download.mjs";
import Home from "lucide-react-native/dist/esm/icons/house.mjs";
import Library from "lucide-react-native/dist/esm/icons/library.mjs";
import Plus from "lucide-react-native/dist/esm/icons/plus.mjs";
import Search from "lucide-react-native/dist/esm/icons/search.mjs";
import type React from "react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCSSVariable } from "uniwind";
import AddBottomSheet from "@/components/AddBottomSheet";
import {
  SIDEBAR_WIDTH,
  TAB_BAR_CONTENT_HEIGHT,
} from "@/components/FloatingPlayer";
import OfflineBanner, {
  OFFLINE_BANNER_HEIGHT,
} from "@/components/OfflineBanner";
import { useIsOnline } from "@/hooks/useIsOnline";
import useApp from "@/stores/app";

// biome-ignore lint/suspicious/noExplicitAny: React Navigation tab button props pass internal elements
function TabButton(props: any) {
  const { children, style, ...rest } = props;

  return (
    <Pressable
      {...rest}
      android_ripple={{ color: "transparent" }}
      style={[
        style,
        {
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingVertical: 4,
        },
      ]}
    >
      {typeof children === "function" ? children({ pressed: false }) : children}
    </Pressable>
  );
}

export default function TabLayout() {
  const { t } = useTranslation();
  const addBottomSheetRef = useRef<BottomSheetModal>(null);
  const primary600 = useCSSVariable("--color-primary-600") as
    | string
    | undefined;
  const isOnline = useIsOnline();
  const isWideLayout = useApp((store) => store.isWideLayout);
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const isOnSearchIndex = segments[segments.length - 1] === "(search)";

  const handleAddTabPress = () => {
    addBottomSheetRef.current?.present();
  };

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarLabelStyle: {
            // Family + weight, like the font-bold utility in global.css: Inter Bold
            // when loaded, bold system font under zh-CN (see app/_layout.tsx).
            fontFamily: "Inter_700Bold",
            fontWeight: "700",
          },
          // In landscape, dock the tab bar to the left as a solid sidebar column;
          // react-navigation lays the screens out to its right automatically and
          // reports useBottomTabBarHeight() === 0.
          tabBarPosition: isWideLayout ? "left" : "bottom",
          // Pinned because react-navigation's default keys off its own
          // breakpoints (≥ 768dp or wider than tall), not ours: a portrait
          // tablet got a stacked sidebar, and a narrow landscape iPhone would get
          // a 32dp compact bar under a player placed for TAB_BAR_CONTENT_HEIGHT.
          tabBarLabelPosition: isWideLayout ? "beside-icon" : "below-icon",
          tabBarStyle: isWideLayout
            ? {
                position: "relative",
                // Pin all three: the sidebar applies its own `minWidth`
                // (getDefaultSidebarWidth) which would otherwise override `width`.
                width: SIDEBAR_WIDTH,
                minWidth: SIDEBAR_WIDTH,
                maxWidth: SIDEBAR_WIDTH,
                backgroundColor: primary600,
                borderTopWidth: 0,
                elevation: 0,
                shadowOpacity: 0,
              }
            : {
                position: "absolute",
                left: 16,
                right: 16,
                bottom: insets.bottom > 0 ? insets.bottom : 12,
                height:
                  TAB_BAR_CONTENT_HEIGHT +
                  (isOnline ? 0 : OFFLINE_BANNER_HEIGHT),
                borderRadius: 26,
                borderWidth: 1,
                borderColor: "rgba(255, 255, 255, 0.08)",
                backgroundColor: "transparent",
                elevation: 8,
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.35,
                shadowRadius: 12,
                paddingBottom: 4,
                paddingTop: 4,
              },
          tabBarButton: (props) =>
            isWideLayout ? (
              <Pressable
                {...(props as React.ComponentProps<typeof Pressable>)}
                android_ripple={{ color: "transparent" }}
              />
            ) : (
              <TabButton {...props} />
            ),
          tabBarBackground: () =>
            isWideLayout ? (
              <View style={{ flex: 1, backgroundColor: primary600 }}>
                <OfflineBanner />
              </View>
            ) : (
              <View
                style={{
                  flex: 1,
                  borderRadius: 26,
                  backgroundColor: "rgba(18, 14, 28, 0.58)",
                  overflow: "hidden",
                }}
              >
                <OfflineBanner />
              </View>
            ),
          tabBarActiveTintColor: "#8B5CF6",
          tabBarInactiveTintColor: "#A1A1AA",
          // The sidebar (uikit, horizontal) draws a rounded accent pill behind
          // the active item; make it transparent so only the tint color marks it.
          tabBarActiveBackgroundColor: isWideLayout ? "transparent" : undefined,
        }}
      >
        <Tabs.Screen
          name="(home)"
          options={{
            title: t("app.home.tabTitle"),
            tabBarIcon: ({ color }) => <Home color={color} size={22} />,
          }}
          listeners={({ navigation }) => ({
            tabPress: (e) => {
              e.preventDefault();
              navigation.navigate("(home)", { screen: "index" });
            },
          })}
        />
        <Tabs.Screen
          name="(search)"
          options={{
            title: t("app.search.title"),
            tabBarIcon: ({ color }) => <Search color={color} size={22} />,
          }}
          listeners={({ navigation }) => ({
            tabPress: (e) => {
              e.preventDefault();
              // Tapping the tab while already sitting on the search index opens
              // the search field straight away (recent-searches autofocuses its
              // input); from anywhere deeper in the stack the tap returns to
              // the index first. `instant` skips the push animation so a double
              // tap doesn't linger on the index sliding out.
              if (isOnSearchIndex) {
                navigation.navigate("(search)", {
                  screen: "recent-searches",
                  params: { instant: "1" },
                });
                return;
              }
              navigation.navigate("(search)", { screen: "index" });
            },
          })}
        />
        <Tabs.Screen
          name="(offline)"
          options={{
            title: t("app.offline.tabTitle", "Offline"),
            tabBarIcon: ({ color }) => <Download color={color} size={22} />,
          }}
          listeners={({ navigation }) => ({
            tabPress: (e) => {
              e.preventDefault();
              navigation.navigate("(offline)", { screen: "index" });
            },
          })}
        />
        <Tabs.Screen
          name="(library)"
          options={{
            title: t("app.library.title"),
            tabBarIcon: ({ color }) => <Library color={color} size={22} />,
          }}
          listeners={({ navigation }) => ({
            tabPress: (e) => {
              e.preventDefault();
              navigation.navigate("(library)", { screen: "index" });
            },
          })}
        />
        <Tabs.Screen
          name="add"
          options={{
            // Only set `href` to hide the tab; when shown, omit it so the
            // custom `tabBarButton` (which suppresses the Android ripple)
            // applies instead of expo-router's href-injected Pressable.
            href: null as never,
            title: t("app.create.title"),
            tabBarIcon: ({ color }) => <Plus size={24} color={color} />,
          }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              handleAddTabPress();
            },
          }}
        />
      </Tabs>
      <AddBottomSheet ref={addBottomSheetRef} />
    </>
  );
}
