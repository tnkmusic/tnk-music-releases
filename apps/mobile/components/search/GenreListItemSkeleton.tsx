import { HStack } from "@/components/ui/hstack";
import { VStack } from "@/components/ui/vstack";
import { Skeleton, SkeletonText } from "../ui/skeleton";

export default function GenreListItemSkeleton() {
  return (
    <HStack className="h-18 bg-[#14131A] border border-white/[0.06] rounded-2xl p-2 items-center flex-1">
      <Skeleton className="w-14 h-14 rounded-xl bg-white/[0.06]" speed={4} />
      <VStack className="flex-1 justify-center ml-2.5 gap-y-1.5">
        <SkeletonText className="h-4 w-3/4 rounded-md" speed={4} />
        <SkeletonText className="h-3 w-1/2 rounded-md" speed={4} />
      </VStack>
    </HStack>
  );
}
