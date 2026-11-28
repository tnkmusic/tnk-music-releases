import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { LegendList, type LegendListRef } from "@legendapp/list/react-native";
import { useRouter } from "expo-router";
import ArrowDownUp from "lucide-react-native/dist/esm/icons/arrow-down-up.mjs";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useWindowDimensions } from "react-native";
import EmptyDisplay from "@/components/EmptyDisplay";
import ErrorDisplay from "@/components/ErrorDisplay";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import SortOptionsSheet, {
  useSortFieldLabel,
} from "@/components/SortOptionsSheet";
import BrowseCategoryGrid from "@/components/search/BrowseCategoryGrid";
import GenreListItem from "@/components/search/GenreListItem";
import GenreListItemSkeleton from "@/components/search/GenreListItemSkeleton";
import SearchHeader from "@/components/search/SearchHeader";
import TabHeaderGradient from "@/components/TabHeaderGradient";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { useGenres } from "@/hooks/backend/useBrowsing";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useScreenBottomPadding } from "@/hooks/useScreenBottomPadding";
import type { Genre } from "@/services/openSubsonic/types";
import useApp from "@/stores/app";
import { useCurrentMusicFolderId } from "@/stores/musicFolders";
import {
  GENRE_SORT_FIELDS,
  GENRE_SORT_SPECS,
  genreSortEnabled,
} from "@/utils/genreSort";
import { gridCellMarginClass, gridColumnCount } from "@/utils/grid";
import { loadingData } from "@/utils/loadingData";
import {
  availableSortFields,
  effectiveSort,
  parseSortType,
  sortItems,
} from "@/utils/sort";
import { cn } from "@/utils/tailwind";

export default function SearchScreen() {
  const { t } = useTranslation();
  const sort = useApp((store) => store.genresSort);
  const setSort = useApp((store) => store.setGenresSort);
  const capabilities = useCapabilities();
  const sortFieldLabel = useSortFieldLabel();
  const router = useRouter();
  const screenBottomPadding = useScreenBottomPadding();
  const musicFolderId = useCurrentMusicFolderId();
  const { data, isLoading, error } = useGenres({ musicFolderId });
  const { width } = useWindowDimensions();

  const numColumns = gridColumnCount(width, {
    minItemWidth: 160,
    minColumns: 2,
    maxColumns: 4,
    paddingHorizontal: 20,
  });

  const bottomSheetModalSortRef = useRef<BottomSheetModal>(null);
  const listRef = useRef<LegendListRef>(null);

  const genres = useMemo(() => data?.genres.genre ?? [], [data]);
  const sortFields = useMemo(
    () =>
      availableSortFields(
        genres,
        GENRE_SORT_SPECS,
        GENRE_SORT_FIELDS,
        genreSortEnabled(capabilities),
      ),
    [genres, capabilities],
  );

  const activeSort = effectiveSort(sort, sortFields, "alphabeticalAsc");

  const sortedGenres = useMemo(
    () => sortItems(genres, activeSort, GENRE_SORT_SPECS),
    [genres, activeSort],
  );

  const handleSearchPress = useCallback(() => {
    router.navigate("/(app)/(tabs)/(search)/recent-searches");
  }, [router]);

  const handlePresentSortModalPress = useCallback(() => {
    bottomSheetModalSortRef.current?.present();
  }, []);

  const handleScrollToGenres = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 310, animated: true });
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset scroll on sort change
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [activeSort]);

  const listHeader = useMemo(() => {
    return (
      <Box className="w-full pt-1">
        <BrowseCategoryGrid onGenresPress={handleScrollToGenres} />

        <HStack className="pb-3 items-center justify-between">
          <Text className="text-white font-bold text-xl">
            {t("app.search.exploreGenres") || "Explore genres"}
          </Text>
          <FadeOutScaleDown onPress={handlePresentSortModalPress}>
            <HStack className="items-center gap-x-1.5 py-1 px-2.5 rounded-full bg-white/[0.06] border border-white/[0.08]">
              <ArrowDownUp size={14} color="#C4B5FD" />
              <Text className="text-zinc-200 font-medium text-xs">
                {sortFieldLabel(parseSortType(activeSort).field)}
              </Text>
            </HStack>
          </FadeOutScaleDown>
        </HStack>
        {error ? <ErrorDisplay error={error} /> : null}
      </Box>
    );
  }, [
    t,
    handleScrollToGenres,
    handlePresentSortModalPress,
    sortFieldLabel,
    activeSort,
    error,
  ]);

  return (
    <Box className="h-full bg-[#0A0A0C]">
      <TabHeaderGradient />
      <SearchHeader onSearchPress={handleSearchPress} />
      <LegendList
        recycleItems
        ref={listRef}
        key={`genres-${numColumns}`}
        data={isLoading ? loadingData(8) : sortedGenres}
        keyExtractor={(item, index) =>
          (item as Genre).value ??
          (item as unknown as { id: string })?.id ??
          `genre-${index}`
        }
        renderItem={({ item, index }: { item: Genre; index: number }) => (
          <Box
            className={cn(
              "flex-1 mb-3",
              gridCellMarginClass(index % numColumns, numColumns),
            )}
          >
            {isLoading ? (
              <GenreListItemSkeleton />
            ) : (
              <GenreListItem genre={item} />
            )}
          </Box>
        )}
        numColumns={numColumns}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={!isLoading ? <EmptyDisplay /> : null}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: screenBottomPadding,
        }}
        showsVerticalScrollIndicator={false}
      />
      <SortOptionsSheet
        ref={bottomSheetModalSortRef}
        fields={sortFields}
        sort={activeSort}
        onSelect={setSort}
      />
    </Box>
  );
}
