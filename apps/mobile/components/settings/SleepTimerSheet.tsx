import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import Timer from "lucide-react-native/dist/esm/icons/timer.mjs";
import { type RefObject, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import CenteredBottomSheetModal from "@/components/CenteredBottomSheetModal";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useSleepTimer } from "@/services/sleepTimer";

const PRESETS = [5, 10, 15, 30, 45, 60] as const;

export default function SleepTimerSheet({
  modalRef,
}: {
  modalRef: RefObject<BottomSheetModal | null>;
}) {
  const { t } = useTranslation();
  const endsAt = useSleepTimer((s) => s.endsAt);
  const endOfTrack = useSleepTimer((s) => s.endOfTrack);
  const setMinutes = useSleepTimer((s) => s.setMinutes);
  const setEndOfTrack = useSleepTimer((s) => s.setEndOfTrack);
  const cancel = useSleepTimer((s) => s.cancel);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt == null) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  const isActive = endsAt != null || endOfTrack;

  const handleCancelPress = () => {
    cancel();
    modalRef.current?.dismiss();
  };

  const handlePresetPress = (minutes: number) => {
    setMinutes(minutes);
    modalRef.current?.dismiss();
  };

  const handleEndOfTrackPress = () => {
    setEndOfTrack();
    modalRef.current?.dismiss();
  };

  return (
    <CenteredBottomSheetModal
      ref={modalRef}
      enableHalfExpand={false}
      backgroundStyle={{
        backgroundColor: "#16141F",
        borderTopWidth: 1,
        borderColor: "rgba(139, 92, 246, 0.25)",
      }}
      handleIndicatorStyle={{
        backgroundColor: "#71717A",
      }}
    >
      <BottomSheetScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: "center" }}
      >
        <Box className="p-6 w-full mb-10">
          <HStack className="items-center mb-6">
            <Box className="w-10 h-10 rounded-xl bg-purple-950/60 border border-purple-500/30 items-center justify-center mr-3.5">
              <Timer size={20} color="#A78BFA" />
            </Box>
            <VStack className="flex-1">
              <Heading className="text-white font-bold" size="md">
                {t("app.player.sleepTimer")}
              </Heading>
              <Text className="text-zinc-400 text-xs mt-0.5">
                Stop playback after a set time
              </Text>
            </VStack>
          </HStack>

          <VStack className="gap-y-2">
            {/* Off Option */}
            <FadeOutScaleDown
              onPress={handleCancelPress}
              className={`p-3.5 rounded-xl border flex-row items-center justify-between ${
                !isActive
                  ? "bg-purple-950/40 border-purple-500/40"
                  : "bg-white/[0.04] border-white/[0.06] active:bg-white/[0.08]"
              }`}
            >
              <Text
                className={`font-semibold text-sm ${
                  !isActive ? "text-[#8B5CF6]" : "text-zinc-300"
                }`}
              >
                {t("app.player.sleepTimerOff")}
              </Text>
              {!isActive && <Check size={18} color="#8B5CF6" />}
            </FadeOutScaleDown>

            {/* Presets */}
            {PRESETS.map((minutes) => {
              const active =
                !endOfTrack &&
                endsAt != null &&
                Math.round((endsAt - now) / 60000) === minutes;
              return (
                <FadeOutScaleDown
                  key={minutes}
                  onPress={() => handlePresetPress(minutes)}
                  className={`p-3.5 rounded-xl border flex-row items-center justify-between ${
                    active
                      ? "bg-purple-950/40 border-purple-500/40"
                      : "bg-white/[0.04] border-white/[0.06] active:bg-white/[0.08]"
                  }`}
                >
                  <Text
                    className={`font-semibold text-sm ${
                      active ? "text-[#8B5CF6]" : "text-zinc-300"
                    }`}
                  >
                    {t("app.player.sleepTimerMinutes", { count: minutes })}
                  </Text>
                  {active && <Check size={18} color="#8B5CF6" />}
                </FadeOutScaleDown>
              );
            })}

            {/* End of Track Option */}
            <FadeOutScaleDown
              onPress={handleEndOfTrackPress}
              className={`p-3.5 rounded-xl border flex-row items-center justify-between ${
                endOfTrack
                  ? "bg-purple-950/40 border-purple-500/40"
                  : "bg-white/[0.04] border-white/[0.06] active:bg-white/[0.08]"
              }`}
            >
              <Text
                className={`font-semibold text-sm ${
                  endOfTrack ? "text-[#8B5CF6]" : "text-zinc-300"
                }`}
              >
                {t("app.player.sleepTimerEndOfTrack")}
              </Text>
              {endOfTrack && <Check size={18} color="#8B5CF6" />}
            </FadeOutScaleDown>
          </VStack>
        </Box>
      </BottomSheetScrollView>
    </CenteredBottomSheetModal>
  );
}
