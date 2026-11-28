import type { Href } from "expo-router";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import SlidersHorizontal from "lucide-react-native/dist/esm/icons/sliders-horizontal.mjs";
import { useTranslation } from "react-i18next";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";

// Each home tab points at the setting that shapes that tab's own feed, and
// names the row it wants scrolled into view (see useHighlightedSetting).
const TARGETS = {
  music: { section: "appearance", highlight: "homeSections" },
  podcasts: { section: "podcasts", highlight: "recommendations" },
  radio: { section: "radio", highlight: "feedTags" },
} as const;

type CustomizeTarget = keyof typeof TARGETS;

/**
 * Footer card of a home tab's feed: a shortcut to the setting that customizes
 * it, and a hint that the feed can be customized at all.
 */
export default function CustomizeHomeCard({
  target,
}: {
  target: CustomizeTarget;
}) {
  const { t } = useTranslation();
  const { section, highlight } = TARGETS[target];

  return (
    <Box className="px-5 mb-6">
      <FadeOutScaleDown
        href={
          {
            pathname: "/settings/[section]",
            params: { section, highlight },
          } as Href
        }
        className="bg-[#141318] border border-white/[0.08] active:border-purple-500/30 rounded-2xl px-4 py-3.5"
      >
        <HStack className="items-center justify-between">
          <HStack className="items-center gap-x-3.5 flex-1 pr-2">
            <Box className="w-10 h-10 rounded-xl bg-purple-950/40 border border-purple-500/20 items-center justify-center">
              <SlidersHorizontal size={20} color="#A78BFA" />
            </Box>
            <VStack className="flex-1 justify-center">
              <Heading
                className="text-white font-bold text-sm"
                numberOfLines={1}
              >
                {t(`app.home.customize.${target}.title`)}
              </Heading>
              <Text className="text-zinc-400 text-xs mt-0.5" numberOfLines={1}>
                {t(`app.home.customize.${target}.description`)}
              </Text>
            </VStack>
          </HStack>
          <ChevronRight size={18} color="#71717A" />
        </HStack>
      </FadeOutScaleDown>
    </Box>
  );
}
