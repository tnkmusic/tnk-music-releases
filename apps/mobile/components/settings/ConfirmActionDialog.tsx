import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
} from "@/components/ui/alert-dialog";
import { Heading } from "@/components/ui/heading";
import { Text } from "@/components/ui/text";
import { cn } from "@/utils/tailwind";

export default function ConfirmActionDialog({
  isOpen,
  onClose,
  title,
  description,
  confirmLabel,
  onConfirm,
  confirmVariant = "primary",
  cancelLabel,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  confirmVariant?: "primary" | "danger";
  /** Omit to render a single-action dialog without a cancel button. */
  cancelLabel?: string;
}) {
  return (
    <AlertDialog isOpen={isOpen} onClose={onClose} size="md">
      <AlertDialogBackdrop />
      <AlertDialogContent className="bg-[#14131A] border border-white/10 rounded-2xl">
        <AlertDialogHeader>
          <Heading className="text-white font-bold" size="md">
            {title}
          </Heading>
        </AlertDialogHeader>
        <AlertDialogBody className="mt-3 mb-4">
          <Text className="text-zinc-300" size="sm">
            {description}
          </Text>
        </AlertDialogBody>
        <AlertDialogFooter className="items-center justify-center">
          {cancelLabel != null && (
            <FadeOutScaleDown
              onPress={onClose}
              className="items-center justify-center py-2.5 px-6 border border-white/20 rounded-full mr-3"
            >
              <Text className="text-white font-bold text-base">
                {cancelLabel}
              </Text>
            </FadeOutScaleDown>
          )}
          <FadeOutScaleDown
            onPress={onConfirm}
            className={cn(
              "items-center justify-center py-2.5 px-6 border rounded-full",
              confirmVariant === "danger"
                ? "border-red-500 bg-red-500"
                : "border-purple-500 bg-purple-500",
              cancelLabel != null && "ml-3",
            )}
          >
            <Text className="text-white font-bold text-base">
              {confirmLabel}
            </Text>
          </FadeOutScaleDown>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
