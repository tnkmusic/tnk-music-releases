import { type ReactNode, useMemo, useRef, useState } from "react";
import GestureSlider from "@/components/GestureSlider";
import WaveformSeekbar from "@/components/player/WaveformSeekbar";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import {
  useIsBuffering,
  useIsTwoColumnPlayer,
  usePlaybackDuration,
  usePlaybackProgress,
  usePlaybackProgressValue,
  usePlayingTrack,
} from "@/hooks/player";
import { useTrackBookmarks } from "@/hooks/useTrackBookmarks";
import { useWaveform } from "@/hooks/useWaveform";
import { isAudioWaveformAvailable } from "@/modules/audio-waveform";
import { seekTo } from "@/services/player";
import { isAnalyzable } from "@/services/waveform";
import useApp from "@/stores/app";
import { formatSeconds } from "@/utils/date";
import { cn } from "@/utils/tailwind";

// Generates stable pseudo-peaks so tracks without pre-computed waveforms
// display a natural varied waveform synchronized with playback.
function generateDeterministicPeaks(
  seed: string | number,
  length = 256,
): Uint8Array {
  const str = String(seed);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const peaks = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const s1 = Math.sin(t * Math.PI * 7 + (hash & 0x7f));
    const s2 = Math.sin(t * Math.PI * 15 + ((hash >> 8) & 0x7f));
    const s3 = Math.cos(t * Math.PI * 27 + ((hash >> 16) & 0x7f));
    const envelope = Math.sin(t * Math.PI);
    const raw =
      Math.abs(s1 * 0.45 + s2 * 0.35 + s3 * 0.2) * (0.35 + 0.65 * envelope);
    peaks[i] = Math.min(255, Math.max(30, Math.floor(raw * 240 + 30)));
  }
  return peaks;
}

// Hold a released seek position until live playback lands within this many
// seconds of it (converted to a fraction for the slider's settle logic).
const SEEK_SETTLE_THRESHOLD = 1.5;

export default function PlaybackSlider({
  // Opt-in per screen: the waveform earns its extra height on the player, but
  // the lyrics view would rather spend that room on lyric lines.
  allowWaveform = false,
  playedColor,
  unplayedColor,
  tickColor,
  centerBadge,
  trackColor,
  fillColor,
  thumbColor,
}: {
  allowWaveform?: boolean;
  playedColor?: string;
  unplayedColor?: string;
  tickColor?: string;
  centerBadge?: ReactNode;
  trackColor?: string;
  fillColor?: string;
  thumbColor?: string;
}) {
  const waveformEnabled = useApp((s) => s.waveformSeekbarEnabled);
  const track = usePlayingTrack();
  // Tracks the analyzer never touches (podcasts, radio, long-form) would sit
  // under placeholder bars forever, so they get the plain slider even with the
  // setting on.
  const showWaveform =
    allowWaveform ||
    (waveformEnabled && isAudioWaveformAvailable() && isAnalyzable(track));
  return showWaveform ? (
    <WaveformVariant
      playedColor={playedColor}
      unplayedColor={unplayedColor}
      tickColor={tickColor}
      centerBadge={centerBadge}
    />
  ) : (
    <SliderVariant
      centerBadge={centerBadge}
      trackColor={trackColor}
      fillColor={fillColor}
      thumbColor={thumbColor}
    />
  );
}

// Common wiring: bookmark ticks, the settle epsilon and the scrub preview all
// derive from duration, which only changes on a track change — never on a tick.
function useSeekWiring() {
  const duration = usePlaybackDuration();
  const hasDuration = duration > 0;
  const track = usePlayingTrack();
  const bookmarks = useTrackBookmarks(track?.id);
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const [scrubSeconds, setScrubSeconds] = useState<number | null>(null);

  return {
    track,
    duration,
    hasDuration,
    scrubSeconds,
    ticks:
      hasDuration && bookmarks.length
        ? bookmarks.map((pos) => pos / duration)
        : undefined,
    settleEpsilon: hasDuration ? SEEK_SETTLE_THRESHOLD / duration : undefined,
    onScrub: (frac: number) => setScrubSeconds(frac * durationRef.current),
    onComplete: (frac: number) => {
      setScrubSeconds(null);
      seekTo(frac * durationRef.current);
    },
  };
}

function WaveformVariant({
  playedColor,
  unplayedColor,
  tickColor,
  centerBadge,
}: {
  playedColor?: string;
  unplayedColor?: string;
  tickColor?: string;
  centerBadge?: ReactNode;
}) {
  const isTwoColumn = useIsTwoColumnPlayer();
  const liveProgress = usePlaybackProgressValue();
  const buffering = useIsBuffering();
  const wiring = useSeekWiring();
  // Keyed on the track id, so peaks arriving for a track the user already
  // skipped past can't overwrite the current one's bars.
  const waveform = useWaveform(wiring.track ?? null);
  const peaks = useMemo(() => {
    if (waveform.peaks && waveform.peaks.length > 0) return waveform.peaks;
    if (wiring.track?.id) return generateDeterministicPeaks(wiring.track.id);
    return null;
  }, [waveform.peaks, wiring.track?.id]);

  return (
    <VStack className={cn(isTwoColumn ? "mb-2" : "mb-4")}>
      <WaveformSeekbar
        peaks={peaks}
        progress={liveProgress}
        disabled={!wiring.hasDuration}
        buffering={buffering}
        ticks={wiring.ticks}
        settleEpsilon={wiring.settleEpsilon}
        resetKey={wiring.track?.id}
        scrubSeconds={wiring.scrubSeconds}
        onScrub={wiring.onScrub}
        onComplete={wiring.onComplete}
        playedColor={playedColor}
        unplayedColor={unplayedColor}
        tickColor={tickColor}
        centerBadge={centerBadge}
      />
      {/* Collapses to nothing in one column; in two columns it grows to keep
          the transport controls at the bottom of the centred column, exactly as
          it does for the plain slider below. */}
      {isTwoColumn && <Box className="flex-1 h-[50px]" />}
    </VStack>
  );
}

function SliderVariant({
  centerBadge,
  trackColor,
  fillColor,
  thumbColor,
}: {
  centerBadge?: ReactNode;
  trackColor?: string;
  fillColor?: string;
  thumbColor?: string;
}) {
  const { currentTime } = usePlaybackProgress();
  const isTwoColumn = useIsTwoColumnPlayer();
  // Live position as a 0..1 shared value, updated on the UI thread (~4 Hz) with
  // no React re-render, so a progress tick can never fight the drag gesture.
  const liveProgress = usePlaybackProgressValue();
  const buffering = useIsBuffering();
  const wiring = useSeekWiring();

  return (
    <VStack className={cn(isTwoColumn ? "mb-2" : "mb-4")}>
      <GestureSlider
        progress={liveProgress}
        disabled={!wiring.hasDuration}
        buffering={buffering}
        ticks={wiring.ticks}
        settleEpsilon={wiring.settleEpsilon}
        resetKey={wiring.track?.id}
        onScrub={wiring.onScrub}
        onComplete={wiring.onComplete}
        trackColor={trackColor}
        fillColor={fillColor}
        thumbColor={thumbColor}
      />
      {isTwoColumn && <Box className="flex-1 h-[50px]" />}
      <HStack className="mt-1.5 items-center justify-between">
        <Text className="text-white/60 text-xs font-medium">
          {formatSeconds(wiring.scrubSeconds ?? currentTime)}
        </Text>
        {centerBadge}
        <Text className="text-white/60 text-xs font-medium">
          {formatSeconds(wiring.duration)}
        </Text>
      </HStack>
    </VStack>
  );
}
