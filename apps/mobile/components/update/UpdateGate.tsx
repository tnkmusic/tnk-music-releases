import UpdateAvailableDialog from "@/components/update/UpdateAvailableDialog";
import { useAppUpdate } from "@/hooks/useAppUpdate";

// Mounted once in the authenticated app shell. Runs the launch and 6-hour
// foreground update checks and drives the direct-APK updater dialog. Store
// builds surface their updates via the OS overlay instead.
export default function UpdateGate() {
  const {
    status,
    update,
    progress,
    errorCode,
    startDownload,
    cancelDownload,
    dismiss,
    reset,
    isStore,
  } = useAppUpdate({ autoCheck: true });

  if (isStore) return null;

  return (
    <UpdateAvailableDialog
      status={status}
      update={update}
      progress={progress}
      errorCode={errorCode}
      onUpdate={startDownload}
      onCancel={cancelDownload}
      onDismiss={dismiss}
      onDone={reset}
    />
  );
}
