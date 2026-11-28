import type { Href } from "expo-router";
import ChevronRight from "lucide-react-native/dist/esm/icons/chevron-right.mjs";
import User from "lucide-react-native/dist/esm/icons/user.mjs";
import { memo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import ErrorDisplay from "@/components/ErrorDisplay";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import ImageWithFallback from "@/components/ImageWithFallback";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { ScrollView } from "@/components/ui/scroll-view";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import type { OpenSubsonicErrorResponse } from "@/services/openSubsonic";

interface HomeSectionProps {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  seeAllHref?: Href;
  isLoading: boolean;
  error?: OpenSubsonicErrorResponse | Error | null;
  isEmpty: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  layout?: "horizontal" | "vertical";
  customEmpty?: ReactNode;
}

function HomeSection({
  title,
  subtitle,
  imageUrl,
  seeAllHref,
  isLoading,
  error,
  isEmpty,
  skeleton,
  children,
  layout = "horizontal",
  customEmpty,
}: HomeSectionProps) {
  const { t } = useTranslation();

  // Hide empty sections completely unless they provide a useful dedicated empty action
  if (!isLoading && !error && isEmpty) {
    if (customEmpty) {
      return (
        <Box className="mb-6">
          <Box className="px-5 mb-3">
            <HStack className="items-center justify-between">
              <Heading
                numberOfLines={1}
                className="text-white font-bold text-lg"
              >
                {title}
              </Heading>
              {seeAllHref && (
                <FadeOutScaleDown href={seeAllHref}>
                  <HStack className="items-center gap-x-1">
                    <Text className="text-[#8B5CF6] font-semibold text-sm">
                      {t("app.shared.seeAll")}
                    </Text>
                    <ChevronRight size={14} color="#8B5CF6" />
                  </HStack>
                </FadeOutScaleDown>
              )}
            </HStack>
          </Box>
          {customEmpty}
        </Box>
      );
    }
    return null;
  }

  return (
    <Box className="mb-6">
      <Box className="px-5 mb-3">
        <HStack className="items-center justify-between gap-x-4">
          <HStack className="items-center gap-x-3 flex-1">
            {imageUrl && (
              <ImageWithFallback
                source={{ uri: imageUrl }}
                className="w-10 h-10 rounded-full aspect-square"
                alt={t("app.artists.coverAlt")}
                fallback={
                  <Box className="w-10 h-10 rounded-full bg-purple-950/60 border border-purple-500/20 items-center justify-center aspect-square">
                    <User size={20} color="#A78BFA" />
                  </Box>
                }
              />
            )}
            {subtitle ? (
              <VStack className="flex-1">
                <Text numberOfLines={1} className="text-zinc-400 text-xs">
                  {subtitle}
                </Text>
                <Heading
                  numberOfLines={1}
                  className="text-white font-bold text-lg"
                >
                  {title}
                </Heading>
              </VStack>
            ) : (
              <Heading
                numberOfLines={1}
                className="text-white font-bold text-lg flex-1"
              >
                {title}
              </Heading>
            )}
          </HStack>
          {seeAllHref && !isLoading && !error && !isEmpty && (
            <FadeOutScaleDown href={seeAllHref}>
              <HStack className="items-center gap-x-1">
                <Text className="text-[#8B5CF6] font-semibold text-sm">
                  {t("app.shared.seeAll")}
                </Text>
                <ChevronRight size={14} color="#8B5CF6" />
              </HStack>
            </FadeOutScaleDown>
          )}
        </HStack>
      </Box>
      {error ? (
        <ErrorDisplay error={error} />
      ) : layout === "vertical" ? (
        <VStack className="px-5 gap-y-2">
          {isLoading ? skeleton : children}
        </VStack>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          directionalLockEnabled={true}
          nestedScrollEnabled={false}
          contentContainerClassName="pl-5 pr-2"
        >
          {isLoading ? skeleton : children}
        </ScrollView>
      )}
    </Box>
  );
}

export default memo(HomeSection);
