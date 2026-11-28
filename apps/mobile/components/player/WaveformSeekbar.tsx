import MaskedView from "@react-native-masked-view/masked-view";
import { memo, type ReactNode, useEffect, useMemo, useRef } from "react";
import { View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { Uniwind } from "uniwind";
import BufferingSweep from "@/components/player/BufferingSweep";
import { Text } from "@/components/ui/text";
import { useIsPlaying, usePlaybackProgress } from "@/hooks/player";
import useScrubGesture from "@/hooks/useScrubGesture";
import { formatSeconds } from "@/utils/date";
import {
  BAR_WIDTH,
  buildMirroredPlaceholder,
  buildMirroredWaveform,
  WAVEFORM_HEIGHT,
} from "@/utils/waveformGeometry";

// The lane below the bars holding the elapsed / total labels. Folding them in
// here rather than adding a row underneath is what keeps the waveform roughly
// cost-neutral in height against the plain slider it replaces.
const LABEL_HEIGHT = 14;
const LABEL_FONT_SIZE = 11;

const TICK_WIDTH = 2;

/**
 * Individual animated waveform bar rendered directly on transparent background.
 * Driven on the UI thread via Reanimated worklets:
 * - Medium-speed multi-harmonic audio visualizer motion (~1.2s - 1.6s cycle).
 * - True progressive reveal: unrevealed bars have opacity 0 (completely invisible);
 *   only bars behind the playback position are revealed in Electric Purple (#8B5CF6).
 * Zero React re-renders on the JS thread during playback.
 */
type BarProps = {
  index: number;
  x: number;
  topH: number;
  bottomH: number;
  animPhase: SharedValue<number>;
  displayFrac: SharedValue<number>;
  pathWidth: number;
  playedColor: string;
};

const AnimatedWaveformBar = memo(function AnimatedWaveformBar({
  index,
  x,
  topH,
  bottomH,
  animPhase,
  displayFrac,
  pathWidth,
  playedColor,
}: BarProps) {
  const animStyle = useAnimatedStyle(() => {
    "worklet";
    const t = animPhase.value;
    // Balanced medium-speed multi-harmonic cycle (~1.2s - 1.6s period)
    const w1 = Math.sin(t * 4.65 + index * 0.22); // ~1.35s period primary wave
    const w2 = Math.sin(t * 3.93 - index * 0.16); // ~1.60s period secondary wave
    const w3 = Math.cos(t * 5.24 + index * 0.35); // ~1.20s subtle visualizer harmonic

    // Moderate movement intensity (balanced ~±20% variation: visible and alive, but not distracting)
    const scale = 1.0 + 0.12 * w1 + 0.06 * w2 + 0.03 * w3;

    const p = Math.min(1, Math.max(0, displayFrac.value));
    const playheadX = p * pathWidth;
    const left = x - 1.5;
    const right = x + 1.5;

    // Fast-path: unrevealed bars are completely invisible (opacity 0)
    let opacity = 0;
    if (playheadX <= left) {
      opacity = 0;
    } else if (playheadX >= right) {
      opacity = 1;
    } else {
      opacity = interpolate(
        playheadX,
        [left, right],
        [0, 1],
        Extrapolation.CLAMP,
      );
    }

    return {
      transform: [{ scaleY: scale }],
      opacity,
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: x - BAR_WIDTH / 2,
          top: 24, // Waveform center line (y = 24)
          width: BAR_WIDTH,
          height: 0,
          overflow: "visible",
        },
        animStyle,
      ]}
    >
      {/* Upper bar extending upwards from y = 24 - 1.5 = 22.5 */}
      <View
        style={{
          position: "absolute",
          bottom: 1.5,
          left: 0,
          width: BAR_WIDTH,
          height: topH,
          borderRadius: BAR_WIDTH / 2,
          backgroundColor: playedColor,
        }}
      />
      {/* Lower reflection bar extending downwards from y = 24 + 1.5 = 25.5 */}
      <View
        style={{
          position: "absolute",
          top: 1.5,
          left: 0,
          width: BAR_WIDTH,
          height: bottomH,
          borderRadius: BAR_WIDTH / 2,
          backgroundColor: playedColor,
          opacity: 0.45,
        }}
      />
    </Animated.View>
  );
});

/**
 * Isolated so the ~4 Hz progress tick re-renders two <Text> nodes instead of the
 * whole seekbar — the bars and their path string are expensive to diff and never
 * change while a track plays.
 */
const TimeLabels = memo(function TimeLabels({
  scrubSeconds,
  centerBadge,
}: {
  scrubSeconds: number | null;
  centerBadge?: ReactNode;
}) {
  const { currentTime, duration } = usePlaybackProgress();
  return (
    <View
      pointerEvents="none"
      style={{
        height: LABEL_HEIGHT,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 4,
      }}
    >
      <Text
        className="text-[#A1A1AA] font-medium"
        style={{ fontSize: LABEL_FONT_SIZE, lineHeight: LABEL_HEIGHT }}
      >
        {formatSeconds(scrubSeconds ?? currentTime)}
      </Text>
      {centerBadge}
      <Text
        className="text-[#A1A1AA] font-medium"
        style={{ fontSize: LABEL_FONT_SIZE, lineHeight: LABEL_HEIGHT }}
      >
        {formatSeconds(duration)}
      </Text>
    </View>
  );
});

type Props = {
  peaks: Uint8Array | null;
  progress: SharedValue<number>;
  disabled?: boolean;
  buffering?: boolean;
  /** Bookmark positions as 0..1 fractions. */
  ticks?: number[];
  settleEpsilon?: number;
  resetKey?: string | number;
  /** Preview position while dragging; null when playback drives the labels. */
  scrubSeconds: number | null;
  onScrub?: (frac: number) => void;
  onComplete?: (frac: number) => void;
  playedColor?: string;
  unplayedColor?: string;
  tickColor?: string;
  centerBadge?: ReactNode;
};

export default function WaveformSeekbar({
  peaks,
  progress,
  disabled = false,
  buffering = false,
  ticks,
  settleEpsilon,
  resetKey,
  scrubSeconds,
  onScrub,
  onComplete,
  playedColor,
  tickColor,
  centerBadge,
}: Props) {
  const [purple500] = Uniwind.getCSSVariable([
    "--color-purple-500",
  ]) as string[];

  const played = playedColor ?? purple500 ?? "#8B5CF6";
  const tick = tickColor ?? purple500 ?? "#8B5CF6";

  const { gesture, onLayout, displayFrac, width } = useScrubGesture({
    progress,
    disabled,
    settleEpsilon,
    resetKey,
    onScrub,
    onComplete,
    hitSlop: { top: 20, bottom: 20, left: 12, right: 12 },
  });

  const isPlaying = useIsPlaying();
  const animPhase = useSharedValue(0);

  // Gentle continuous time progression in seconds (1.0 unit per 1000 ms)
  useEffect(() => {
    if (isPlaying) {
      animPhase.value = withRepeat(
        withTiming(animPhase.value + 120, {
          duration: 120000,
          easing: Easing.linear,
        }),
        -1,
      );
    } else {
      cancelAnimation(animPhase);
    }
  }, [isPlaying, animPhase]);

  // Reset to idle waveform state on track change when not playing
  const lastResetKeyRef = useRef(resetKey);
  useEffect(() => {
    if (lastResetKeyRef.current !== resetKey) {
      lastResetKeyRef.current = resetKey;
      if (!isPlaying) {
        animPhase.value = 0;
      }
    }
  }, [resetKey, isPlaying, animPhase]);

  // Rounded, because a fractional layout width (rotation, the wide layout's flex
  // maths) would otherwise rebuild the path string on every layout pass.
  const pathWidth = Math.round(width);
  const waveform = useMemo(
    () =>
      peaks && peaks.length > 0
        ? buildMirroredWaveform(peaks, pathWidth)
        : buildMirroredPlaceholder(pathWidth),
    [peaks, pathWidth],
  );

  const THUMB_SIZE = 10;
  const thumbStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, displayFrac.value));
    return {
      transform: [{ translateX: p * pathWidth - THUMB_SIZE / 2 }],
    };
  });

  return (
    <View>
      <GestureDetector gesture={gesture}>
        <View style={{ height: WAVEFORM_HEIGHT }} onLayout={onLayout}>
          {pathWidth > 0 && (
            <>
              {/* Waveform bars revealed progressively on transparent background */}
              {waveform.barsData.map((bar, index) => (
                <AnimatedWaveformBar
                  key={bar.x}
                  index={index}
                  x={bar.x}
                  topH={bar.topH}
                  bottomH={bar.bottomH}
                  animPhase={animPhase}
                  displayFrac={displayFrac}
                  pathWidth={pathWidth}
                  playedColor={played}
                />
              ))}

              {/* Small, Elegant Circular Seek Thumb Indicator */}
              <Animated.View
                pointerEvents="none"
                style={[
                  {
                    position: "absolute",
                    left: 0,
                    top: 24 - THUMB_SIZE / 2,
                    width: THUMB_SIZE,
                    height: THUMB_SIZE,
                    borderRadius: THUMB_SIZE / 2,
                    backgroundColor: "#FFFFFF",
                    borderWidth: 2,
                    borderColor: played,
                  },
                  thumbStyle,
                ]}
              />

              {buffering && (
                // Masked to the bars themselves: swept across the plain box it
                // reads as a banner behind the waveform rather than the waveform
                // pulsing. The mask is the same path the bars are drawn from, so
                // the band only ever lights up bar pixels.
                <MaskedView
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: pathWidth,
                    height: WAVEFORM_HEIGHT,
                  }}
                  maskElement={
                    <Svg width={pathWidth} height={WAVEFORM_HEIGHT}>
                      <Path
                        d={`${waveform.upperPath}${waveform.reflectionPath}`}
                        stroke="#fff"
                        strokeWidth={BAR_WIDTH}
                        strokeLinecap="round"
                        fill="none"
                      />
                    </Svg>
                  }
                >
                  <BufferingSweep />
                </MaskedView>
              )}
              {ticks?.map((frac) => (
                <View
                  key={frac}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: Math.min(1, Math.max(0, frac)) * pathWidth,
                    top: 0,
                    width: TICK_WIDTH,
                    height: WAVEFORM_HEIGHT,
                    backgroundColor: tick,
                  }}
                />
              ))}
            </>
          )}
        </View>
      </GestureDetector>
      <TimeLabels scrubSeconds={scrubSeconds} centerBadge={centerBadge} />
    </View>
  );
}
