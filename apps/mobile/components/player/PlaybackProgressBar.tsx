import Animated, { useAnimatedStyle } from "react-native-reanimated";
import BufferingSweep from "@/components/player/BufferingSweep";
import { Box } from "@/components/ui/box";
import { useIsBuffering, usePlaybackProgressValue } from "@/hooks/player";
import { cn } from "@/utils/tailwind";

export default function PlaybackProgressBar({
  position = "bottom",
}: {
  position?: "top" | "bottom" | "inset";
}) {
  // Driven on the UI thread from a shared value. This bar lives in the always-on
  // FloatingPlayer, so re-rendering it on every ~4 Hz progress tick would commit
  // a layout on the JS thread app-wide; the animated width avoids React renders.
  const progress = usePlaybackProgressValue();
  const buffering = useIsBuffering();
  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  if (position === "inset") {
    return (
      <Box className="h-[3px] bg-white/10 rounded-full mx-3 mb-1.5 overflow-hidden">
        <Animated.View
          className="h-full bg-[#8B5CF6] rounded-full"
          style={fillStyle}
        />
        {buffering && <BufferingSweep />}
      </Box>
    );
  }

  return (
    <Box
      className={cn(
        "absolute left-0 right-0 h-0.5 bg-primary-100",
        position === "top" ? "top-0" : "bottom-0",
      )}
      style={{ zIndex: 3 }}
    >
      <Animated.View className="h-full bg-white" style={fillStyle} />
      {buffering && <BufferingSweep />}
    </Box>
  );
}
