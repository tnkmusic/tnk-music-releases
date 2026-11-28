import { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import KaraokeLine from "@/components/player/KaraokeLine";
import { Text } from "@/components/ui/text";
import type { CueLine } from "@/services/openSubsonic/types";
import type { LyricAlign } from "@/utils/lyrics";
import { cn } from "@/utils/tailwind";

export const LYRICS_LINE_HEIGHT = 64;

const ALIGN_ITEMS: Record<LyricAlign, "flex-start" | "flex-end" | "center"> = {
  left: "flex-start",
  right: "flex-end",
  center: "center",
};

const ALIGN_TEXT: Record<LyricAlign, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

export default function LyricsLine({
  value,
  isActive,
  isPast,
  onPress,
  cueLine,
  offsetMs = 0,
  align = "left",
  muted = false,
  plain = false,
  variant = "default",
}: {
  value: string;
  isActive: boolean;
  isPast: boolean;
  onPress?: () => void;
  cueLine?: CueLine;
  offsetMs?: number;
  align?: LyricAlign;
  muted?: boolean;
  plain?: boolean;
  variant?: "default" | "spotify" | "tnk";
}) {
  const isSpotify = variant === "spotify";
  const isTnk = variant === "tnk";
  const isImmersive = isSpotify || isTnk;
  const defaultInactiveOpacity = isTnk
    ? isPast
      ? 0.4
      : 0.45
    : isSpotify
      ? 0.75
      : isPast
        ? 0.5
        : 0.85;
  const opacity = useSharedValue(
    plain ? (isImmersive ? 0.95 : 0.9) : isActive ? 1 : defaultInactiveOpacity,
  );
  const scale = useSharedValue(plain || isActive ? 1 : 0.96);

  useEffect(() => {
    if (plain) {
      opacity.value = isImmersive ? 0.95 : 0.9;
      scale.value = 1;
      return;
    }
    const targetOpacity = isActive ? 1 : defaultInactiveOpacity;
    opacity.value = withTiming(targetOpacity, {
      duration: 250,
    });
    scale.value = withTiming(isActive ? 1 : 0.96, { duration: 250 });
  }, [isActive, plain, opacity, scale, isImmersive, defaultInactiveOpacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const activeClass = muted
    ? "text-primary-400 font-bold text-lg"
    : isTnk
      ? "text-white font-bold text-[28px] leading-[44px] tracking-tight"
      : isSpotify
        ? "text-white font-bold text-[28px] leading-[38px] tracking-tight"
        : "text-[#8B5CF6] font-bold text-2xl tracking-tight";
  const pastClass = muted
    ? "text-zinc-600 text-base"
    : isTnk
      ? "text-white/40 font-semibold text-[21px] leading-[34px]"
      : isSpotify
        ? "text-[#FFD1D5]/75 font-semibold text-[21px] leading-[31px]"
        : "text-zinc-500 font-medium text-lg";
  const upcomingClass = muted
    ? "text-zinc-400 text-base"
    : isTnk
      ? "text-white/40 font-semibold text-[21px] leading-[34px]"
      : isSpotify
        ? "text-[#FFD1D5]/75 font-semibold text-[21px] leading-[31px]"
        : "text-zinc-200 font-medium text-lg";
  const plainClass = muted
    ? "text-zinc-400 text-base"
    : isImmersive
      ? "text-white/90 font-medium text-[21px] leading-[34px]"
      : "text-white font-medium text-lg";

  const textClass = cn(
    plain
      ? plainClass
      : isActive
        ? activeClass
        : isPast
          ? pastClass
          : upcomingClass,
    ALIGN_TEXT[align],
  );

  const tnkStyle = isTnk
    ? {
        width: "100%" as const,
        lineHeight: isActive ? 44 : 34,
        paddingVertical: 3,
      }
    : undefined;

  const trimmed = value?.trim();
  const content = (
    <Animated.View
      style={[
        plain
          ? { paddingVertical: isImmersive ? 6 : 6 }
          : {
              minHeight: isImmersive ? 48 : LYRICS_LINE_HEIGHT,
              justifyContent: "center",
              marginVertical: isImmersive ? 4 : 0,
            },
        { alignItems: ALIGN_ITEMS[align] },
        animatedStyle,
      ]}
    >
      {isTnk ? (
        cueLine?.cue?.length ? (
          <KaraokeLine
            cueLine={cueLine}
            offsetMs={offsetMs}
            textClassName={textClass}
          />
        ) : (
          <Text className={textClass} style={tnkStyle}>
            {trimmed || " "}
          </Text>
        )
      ) : isSpotify ? (
        isActive ? (
          <Animated.View
            style={{
              flexDirection: "row",
              alignItems: "stretch",
              width: "100%",
            }}
          >
            <Animated.View
              style={{
                width: 4.5,
                backgroundColor: "#FFFFFF",
                borderRadius: 2.5,
                marginRight: 14,
                minHeight: 34,
              }}
            />
            {cueLine?.cue?.length ? (
              <KaraokeLine
                cueLine={cueLine}
                offsetMs={offsetMs}
                textClassName={textClass}
              />
            ) : (
              <Text
                className={textClass}
                style={{
                  flex: 1,
                  lineHeight: 38,
                }}
              >
                {trimmed || " "}
              </Text>
            )}
          </Animated.View>
        ) : (
          <Animated.View style={{ paddingLeft: 18.5, width: "100%" }}>
            <Text
              className={textClass}
              style={{
                lineHeight: 31,
              }}
            >
              {trimmed || " "}
            </Text>
          </Animated.View>
        )
      ) : isActive && cueLine?.cue?.length ? (
        <KaraokeLine
          cueLine={cueLine}
          offsetMs={offsetMs}
          textClassName={textClass}
        />
      ) : (
        <Text className={textClass}>{trimmed || " "}</Text>
      )}
    </Animated.View>
  );

  if (!onPress) return content;
  return <FadeOutScaleDown onPress={onPress}>{content}</FadeOutScaleDown>;
}
