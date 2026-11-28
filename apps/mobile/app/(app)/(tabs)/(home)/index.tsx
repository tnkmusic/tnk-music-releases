import { LegendList, type ViewToken } from "@legendapp/list/react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createEnabledSectionsStore,
  EnabledSectionsProvider,
} from "@/components/home/enabledSections";
import HomeHeader from "@/components/home/HomeHeader";
import RecentlyPlayedTracksSection from "@/components/home/sections/RecentlyPlayedTracksSection";
import RecentPlaysSection from "@/components/home/sections/RecentPlaysSection";
import TracksSection from "@/components/home/sections/TracksSection";
import TabHeaderGradient from "@/components/TabHeaderGradient";
import { Box } from "@/components/ui/box";
import { useHomeSectionAvailability } from "@/hooks/useHomeSectionAvailability";
import { useScreenBottomPadding } from "@/hooks/useScreenBottomPadding";
import { getIsEffectivelyOnline } from "@/services/network";
import useApp from "@/stores/app";
import { buildHomeFeed, type HomeSectionDescriptor } from "@/utils/homeFeed";
import { invalidateKeys } from "@/utils/invalidateKeys";

// A section counts as "seen" once half of it is on screen (not a 1px sliver).
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 50 };
const SECTION_LOOKAHEAD = 2;
const INITIAL_ENABLED_INDEX = 4;
const BACKFILL_BATCH = 2;
const BACKFILL_INTERVAL_MS = 350;
const BACKFILL_START_DELAY_MS = 800;

// Query-key prefixes backing the home feed sections, refetched on pull-to-refresh
const HOME_REFRESH_KEYS = [["recentlyPlayedSongs"], ["songs"]] as const;

const keyExtractor = (item: HomeSectionDescriptor) => item.id;
const getItemType = (item: HomeSectionDescriptor) => item.kind;

export default function HomeScreen() {
  const screenBottomPadding = useScreenBottomPadding();
  const availability = useHomeSectionAvailability();
  const hiddenHomeSections = useApp((store) => store.hiddenHomeSections);
  const homeSectionOrder = useApp((store) => store.homeSectionOrder);
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    // Don't hit an unreachable server / dead network — bail so the spinner
    // retracts and the RQ cache is left untouched.
    if (!getIsEffectivelyOnline()) return;
    setRefreshing(true);
    try {
      await invalidateKeys(queryClient, HOME_REFRESH_KEYS);
    } finally {
      setRefreshing(false);
    }
  }, [queryClient]);

  const sections = useMemo(
    () =>
      buildHomeFeed({
        availability,
        hiddenSections: hiddenHomeSections,
        order: homeSectionOrder,
      }),
    [availability, hiddenHomeSections, homeSectionOrder],
  );

  const [enabledSections] = useState(() =>
    createEnabledSectionsStore(INITIAL_ENABLED_INDEX),
  );

  const sectionCount = sections.length;
  useEffect(() => {
    if (enabledSections.getEnabledThrough() >= sectionCount - 1) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (delay: number) => {
      timer = setTimeout(() => {
        const next = Math.min(
          enabledSections.getEnabledThrough() + BACKFILL_BATCH,
          sectionCount - 1,
        );
        enabledSections.advanceTo(next);
        if (next < sectionCount - 1) schedule(BACKFILL_INTERVAL_MS);
      }, delay);
    };
    schedule(BACKFILL_START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [sectionCount, enabledSections]);

  const handleViewableItemsChanged = useCallback(
    ({
      viewableItems,
    }: {
      viewableItems: ViewToken<HomeSectionDescriptor>[];
    }) => {
      let maxIndex = -1;
      for (const v of viewableItems) {
        if (typeof v.index === "number" && v.index > maxIndex) {
          maxIndex = v.index;
        }
      }
      if (maxIndex >= 0) {
        enabledSections.advanceTo(maxIndex + SECTION_LOOKAHEAD);
      }
    },
    [enabledSections],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: HomeSectionDescriptor; index: number }) => {
      switch (item.kind) {
        case "recentPlays":
          return <RecentPlaysSection />;
        case "recentlyPlayedTracks":
          return <RecentlyPlayedTracksSection sectionIndex={index} />;
        case "tracks":
          return <TracksSection sectionIndex={index} />;
      }
    },
    [],
  );

  const contentContainerStyle = useMemo(
    () => ({ paddingBottom: screenBottomPadding }),
    [screenBottomPadding],
  );

  return (
    <Box className="flex-1">
      <TabHeaderGradient />
      <HomeHeader />
      <EnabledSectionsProvider store={enabledSections}>
        <LegendList
          recycleItems
          data={sections}
          keyExtractor={keyExtractor}
          getItemType={getItemType}
          renderItem={renderItem}
          estimatedItemSize={275}
          onViewableItemsChanged={handleViewableItemsChanged}
          viewabilityConfig={VIEWABILITY_CONFIG}
          drawDistance={500}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={contentContainerStyle}
        />
      </EnabledSectionsProvider>
    </Box>
  );
}
