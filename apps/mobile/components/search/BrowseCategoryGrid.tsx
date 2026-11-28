import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import Disc3 from "lucide-react-native/dist/esm/icons/disc-3.mjs";
import Folder from "lucide-react-native/dist/esm/icons/folder.mjs";
import ListMusic from "lucide-react-native/dist/esm/icons/list-music.mjs";
import Music2 from "lucide-react-native/dist/esm/icons/music-2.mjs";
import Tag from "lucide-react-native/dist/esm/icons/tag.mjs";
import User from "lucide-react-native/dist/esm/icons/user.mjs";
import { type ComponentType, memo } from "react";
import { Pressable } from "react-native";
import Svg, {
  Defs,
  Path,
  Stop,
  LinearGradient as SvgLinearGradient,
} from "react-native-svg";
import { Box } from "@/components/ui/box";
import { HStack } from "@/components/ui/hstack";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import useApp from "@/stores/app";

interface CategoryItem {
  id: string;
  title: string;
  icon: ComponentType<{ size: number; color: string }>;
  accentColor: string;
  onPress: (
    router: ReturnType<typeof useRouter>,
    onGenresPress?: () => void,
  ) => void;
}

const CATEGORIES: CategoryItem[] = [
  {
    id: "songs",
    title: "Songs",
    icon: Music2,
    accentColor: "#A78BFA",
    onPress: (router) => {
      router.push("/tracks");
    },
  },
  {
    id: "albums",
    title: "Albums",
    icon: Disc3,
    accentColor: "#6366F1",
    onPress: (router) => {
      router.push("/albums");
    },
  },
  {
    id: "artists",
    title: "Artists",
    icon: User,
    accentColor: "#D946EF",
    onPress: (router) => {
      router.push("/artists");
    },
  },
  {
    id: "genres",
    title: "Genres",
    icon: Tag,
    accentColor: "#F59E0B",
    onPress: (_router, onGenresPress) => {
      onGenresPress?.();
    },
  },
  {
    id: "playlists",
    title: "Playlists",
    icon: ListMusic,
    accentColor: "#22D3EE",
    onPress: (router) => {
      router.push("/(app)/(tabs)/(home)/playlists");
    },
  },
  {
    id: "folders",
    title: "Folders",
    icon: Folder,
    accentColor: "#3B82F6",
    onPress: (router) => {
      useApp.getState().setLibraryFilter(["folders"]);
      router.navigate("/(app)/(tabs)/(library)");
    },
  },
];

function CategoryWave({ color, id }: { color: string; id: string }) {
  const gradId = `cat-wave-${id}`;
  return (
    <Svg
      width={72}
      height={48}
      viewBox="0 0 72 48"
      style={{ position: "absolute", right: 0, bottom: 0 }}
      pointerEvents="none"
    >
      <Defs>
        <SvgLinearGradient id={gradId} x1="0" y1="1" x2="1" y2="0">
          <Stop offset="0%" stopColor={color} stopOpacity="0" />
          <Stop offset="50%" stopColor={color} stopOpacity="0.45" />
          <Stop offset="100%" stopColor={color} stopOpacity="0.85" />
        </SvgLinearGradient>
      </Defs>
      <Path
        d="M 0 48 C 24 44, 38 32, 72 12"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
      />
      <Path
        d="M 10 48 C 30 46, 46 36, 72 20"
        fill="none"
        stroke={`url(#${gradId})`}
        strokeWidth="1.2"
        opacity="0.4"
      />
    </Svg>
  );
}

interface BrowseCategoryGridProps {
  className?: string;
  onGenresPress?: () => void;
}

function BrowseCategoryGrid({
  className,
  onGenresPress,
}: BrowseCategoryGridProps) {
  const router = useRouter();

  const rows: [CategoryItem, CategoryItem][] = [
    [CATEGORIES[0], CATEGORIES[1]],
    [CATEGORIES[2], CATEGORIES[3]],
    [CATEGORIES[4], CATEGORIES[5]],
  ];

  return (
    <Box className={className ?? "mb-6"}>
      <Text className="text-white font-bold text-xl mb-3">
        Browse by category
      </Text>
      <VStack className="gap-y-2.5">
        {rows.map(([left, right]) => (
          <HStack key={`row-${left.id}-${right.id}`} className="gap-x-3">
            {[left, right].map((item) => {
              const Icon = item.icon;
              return (
                <Pressable
                  key={item.id}
                  className="flex-1"
                  onPress={() => item.onPress(router, onGenresPress)}
                >
                  <Box className="h-14 bg-[#14131A] border border-white/[0.08] rounded-2xl flex-row items-center px-3.5 relative overflow-hidden active:bg-white/[0.08] active:border-purple-500/40">
                    <LinearGradient
                      colors={["transparent", `${item.accentColor}12`]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        left: 0,
                        right: 0,
                      }}
                      pointerEvents="none"
                    />
                    <CategoryWave color={item.accentColor} id={item.id} />
                    <Icon size={22} color={item.accentColor} />
                    <Text className="text-white font-bold text-[15px] ml-3">
                      {item.title}
                    </Text>
                  </Box>
                </Pressable>
              );
            })}
          </HStack>
        ))}
      </VStack>
    </Box>
  );
}

export default memo(BrowseCategoryGrid);
