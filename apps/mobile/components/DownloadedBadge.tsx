import Check from "lucide-react-native/dist/esm/icons/check.mjs";
import { Box } from "@/components/ui/box";
import { cn } from "@/utils/tailwind";

interface DownloadedBadgeProps {
  // Diameter of the badge in px. Defaults to 16px.
  size?: number;
  className?: string;
}

// Electric Purple circle with a white checkmark, shown wherever an item is
// present in offline downloads. Replaces old green arrow indicator.
export default function DownloadedBadge({
  size = 16,
  className,
}: DownloadedBadgeProps) {
  return (
    <Box
      className={cn(
        "flex items-center justify-center rounded-full bg-[#8B5CF6]",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Check color="#FFFFFF" size={size * 0.7} strokeWidth={3} />
    </Box>
  );
}
