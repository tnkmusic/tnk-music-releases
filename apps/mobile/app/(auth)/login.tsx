import type { BottomSheetModal } from "@gorhom/bottom-sheet";
import { useForm } from "@tanstack/react-form";
import axios from "axios";
import { formatISO } from "date-fns/formatISO";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import ArrowRight from "lucide-react-native/dist/esm/icons/arrow-right.mjs";
import EyeIcon from "lucide-react-native/dist/esm/icons/eye.mjs";
import EyeOffIcon from "lucide-react-native/dist/esm/icons/eye-off.mjs";
import Lock from "lucide-react-native/dist/esm/icons/lock.mjs";
import User from "lucide-react-native/dist/esm/icons/user.mjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, Platform, TextInput } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { Uniwind } from "uniwind";
import Logo from "@/assets/images/logo.svg";
import CertificateTrustDialog from "@/components/auth/CertificateTrustDialog";
import LocalLibraryInfoDialog from "@/components/auth/LocalLibraryInfoDialog";
import ServerStatusIndicator from "@/components/auth/ServerStatusIndicator";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import AdvancedSettingsSection from "@/components/forms/AdvancedSettingsSection";
import ClientCertificateField from "@/components/forms/ClientCertificateField";
import CustomHeadersField from "@/components/forms/CustomHeadersField";
import FallbackUrlField from "@/components/forms/FallbackUrlField";
import FieldError, {
  handleFieldBlur,
  showFieldError,
} from "@/components/forms/FieldError";
import LibraryPathField from "@/components/forms/LibraryPathField";
import LocalPathsField from "@/components/forms/LocalPathsField";
import PlainPasswordAuthField from "@/components/forms/PlainPasswordAuthField";
import UrlInputField, {
  protocolsForServerType,
  realignUrlProtocol,
} from "@/components/forms/UrlInputField";
import LoginBackground from "@/components/LoginBackground";
import ServerConnectionDetailsSheet from "@/components/player/ServerConnectionDetailsSheet";
import { Box } from "@/components/ui/box";
import {
  Checkbox,
  CheckboxIcon,
  CheckboxIndicator,
  CheckboxLabel,
} from "@/components/ui/checkbox";
import { FormControl } from "@/components/ui/form-control";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { CheckIcon } from "@/components/ui/icon";
import { Input, InputField, InputSlot } from "@/components/ui/input";
import { Pressable } from "@/components/ui/pressable";
import { Spinner } from "@/components/ui/spinner";
import { Text } from "@/components/ui/text";
import {
  Toast,
  ToastDescription,
  ToastTitle,
  useToast,
} from "@/components/ui/toast";
import { VStack } from "@/components/ui/vstack";
import { isSmbAvailable } from "@/modules/smb";
import {
  hostnameFromUrl,
  isSslTrustAvailable,
  trustCertificate,
} from "@/modules/ssl-trust";
import {
  authenticateWithFallback,
  loginFailureMessage,
  loginFailureStatus,
  SslUntrustedError,
} from "@/services/auth/authenticate";
import { sessionUsernameFor } from "@/services/auth/sessionUsername";
import {
  isNetworkShareType,
  speaksHttpType,
  usesSubsonicAuthType,
} from "@/services/backend/serverTraits";
import { reportError, scrubUrl } from "@/services/errorReporting";
import { parseSmbUrl } from "@/services/fileSource/smbAddress";
import { foldersRemoved, samePaths } from "@/services/local/paths";
import { syncSslClientCertificates, syncSslProxy } from "@/services/sslTrust";
import useAuth, { loginSchema } from "@/stores/auth";
import { flagLocalRescanOnEntry } from "@/stores/localLibrary";
import useRecentPlays from "@/stores/recentPlays";
import useServers, {
  cleanOptionalUrl,
  headerRecordToRows,
  headerRowsToRecord,
  isBlankUrlInput,
  type ServerType,
} from "@/stores/servers";
import { cn } from "@/utils/tailwind";
import { TOAST_DURATION } from "@/utils/toastDuration";

const DEFAULT_NAVIDROME_URL = "https://music.tnk21.com";

type AuthView = "navidrome" | "library";

function LogoGlow({ size = 150 }: { size?: number }) {
  return (
    <Box
      pointerEvents="none"
      className="absolute items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 160 160">
        <Defs>
          <RadialGradient id="purpleGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.45" />
            <Stop offset="45%" stopColor="#8B5CF6" stopOpacity="0.15" />
            <Stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="80" cy="80" r="80" fill="url(#purpleGlow)" />
      </Svg>
    </Box>
  );
}

function BottomGlow() {
  return (
    <Box
      pointerEvents="none"
      className="absolute bottom-0 left-0 right-0 h-56 items-center justify-end overflow-hidden"
    >
      <Svg width="100%" height="100%" viewBox="0 0 400 200">
        <Defs>
          <RadialGradient id="bottomGlow" cx="50%" cy="100%" r="70%">
            <Stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.25" />
            <Stop offset="60%" stopColor="#8B5CF6" stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="200" cy="200" r="200" fill="url(#bottomGlow)" />
      </Svg>
    </Box>
  );
}

export default function LoginScreen() {
  const [white] = Uniwind.getCSSVariable(["--color-white"]) as string[];
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{
    serverId?: string;
    username?: string;
  }>();
  const servers = useServers((store) => store.servers);
  const allUsers = useServers((store) => store.users);
  const addServer = useServers((store) => store.addServer);
  const setCurrentServer = useServers((store) => store.setCurrentServer);
  const addOrUpdateUser = useServers((store) => store.addOrUpdateUser);
  const login = useAuth((store) => store.login);
  const insets = useSafeAreaInsets();
  // biome-ignore lint/suspicious/noExplicitAny: gluestack ref typing
  const usernameRef = useRef<any>(null);
  // biome-ignore lint/suspicious/noExplicitAny: gluestack ref typing
  const passwordRef = useRef<any>(null);

  const preselectedServer = useMemo(
    () =>
      params.serverId
        ? servers.find((s) => s.id === params.serverId)
        : servers.find((s) => s.current),
    [params.serverId, servers],
  );

  const serverDetailsSheetRef = useRef<BottomSheetModal>(null);
  const [view, setView] = useState<AuthView>("navidrome");

  const [showPassword, setShowPassword] = useState(false);
  const [showLocalInfo, setShowLocalInfo] = useState(false);
  // URL whose certificate the user is being asked to trust (TOFU). Set when a
  // login attempt fails with an untrusted TLS certificate; cleared on
  // cancel/trust.
  const [sslPromptUrl, setSslPromptUrl] = useState<string | null>(null);
  // Default to saving credentials so users stay logged in securely.
  const [saveCredentials, setSaveCredentials] = useState(() =>
    preselectedServer && params.username
      ? allUsers.some(
          (u) =>
            u.serverId === preselectedServer.id &&
            u.username === params.username &&
            !!u.password,
        )
      : true,
  );

  const libraryTabs: { value: ServerType; label: string }[] = useMemo(
    () => [
      {
        value: "local" as ServerType,
        label: t("auth.login.libraryTabLocal"),
      },
      ...(isSmbAvailable()
        ? [{ value: "smb" as ServerType, label: t("auth.login.serverTypeSmb") }]
        : []),
      {
        value: "webdav" as ServerType,
        label: t("auth.login.serverTypeWebdav"),
      },
    ],
    [t],
  );

  const form = useForm({
    defaultValues: {
      username: params.username ?? "",
      password: "",
      url: preselectedServer?.url || DEFAULT_NAVIDROME_URL,
      type: (preselectedServer?.type ?? "navidrome") as ServerType,
      paths: (preselectedServer?.paths ?? []) as string[],
      libraryPath: preselectedServer?.libraryPath ?? "",
      mtlsAlias: preselectedServer?.mtlsAlias ?? "",
      fallbackUrl: preselectedServer?.fallbackUrl ?? "",
      headers: headerRecordToRows(preselectedServer?.headers),
      plainPasswordAuth: !!preselectedServer?.plainPasswordAuth,
    },
    validators: {
      onChange: loginSchema,
    },
    onSubmit: async ({ value }) => {
      try {
        const serverType: ServerType = value.type;
        const trimmedUrl =
          serverType === "navidrome"
            ? value.url?.trim() || DEFAULT_NAVIDROME_URL
            : (value.url ?? "").trim();
        const trimmedUsername = (value.username ?? "").trim();
        const trimmedPassword = (value.password ?? "").trim();

        if (serverType === "local") {
          const paths = (value.paths ?? [])
            .map((p) => p.trim())
            .filter(Boolean);
          if (paths.length === 0) {
            toast.show({
              placement: "top",
              duration: TOAST_DURATION.default,
              render: () => (
                <Toast action="error">
                  <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                  <ToastDescription>
                    {t("auth.login.localNoPaths")}
                  </ToastDescription>
                </Toast>
              ),
            });
            return;
          }
          // Single local server (no remote URL, no multiple accounts): a fixed
          // sentinel URL/username so the per-(server,user) scope is stable.
          const existing = servers.find((s) => s.type === "local");
          const localPathsChanged =
            !!existing && !samePaths(existing.paths ?? [], paths);
          const localFoldersRemoved =
            !!existing && foldersRemoved(existing.paths ?? [], paths);
          // Folders changed since the last session: flag a rescan so the app
          // layout re-opens the indexing gate once the store rehydrates (doing
          // it here, pre-hydration, would clobber the persisted favourites).
          if (localPathsChanged) {
            flagLocalRescanOnEntry();
          }
          const server = addServer({
            name: existing?.name ?? t("auth.login.localLibraryName"),
            url: "local",
            type: "local",
            paths,
          });
          setCurrentServer(server.id);
          login({
            serverId: server.id,
            url: "local",
            username: "local",
            password: "",
            serverType: "local",
          });
          // A dropped folder prunes its albums, so home shortcuts pointing at
          // them go stale. Clear now that the scope is `local` (post-login);
          // clearing over stale/empty is the intent, so hydration timing is moot.
          if (localFoldersRemoved) {
            useRecentPlays.getState().clearRecentPlays();
          }
        } else {
          // The same shape check the server forms run before saving: `z.url()`
          // accepts `smb://host` with no share name, so without this the only
          // feedback is a failed sign-in — and the message that explains the
          // right shape needs i18n, which the schema can't reach.
          const smbAddresses =
            serverType === "smb"
              ? [trimmedUrl, value.fallbackUrl].filter(
                  (address) => !isBlankUrlInput(address),
                )
              : [];
          if (smbAddresses.some((address) => !parseSmbUrl(address))) {
            toast.show({
              placement: "top",
              duration: TOAST_DURATION.longer,
              render: () => (
                <Toast action="error">
                  <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
                  <ToastDescription>
                    {t("auth.login.smbUrlInvalid")}
                  </ToastDescription>
                </Toast>
              ),
            });
            return;
          }
          const mtlsAlias = speaksHttpType(serverType)
            ? value.mtlsAlias?.trim() || undefined
            : undefined;
          const fallbackUrl = cleanOptionalUrl(value.fallbackUrl);
          // SMB speaks its own wire protocol, so there is no request to put a
          // header on — services/serverHeaders.ts drops them for it anyway.
          const headers = speaksHttpType(serverType)
            ? headerRowsToRecord(value.headers)
            : undefined;
          // Only meaningful for the Subsonic backends; Jellyfin authenticates
          // with an access token, and the index-backed types have no Subsonic
          // endpoint at all, so neither ever sees these params.
          const plainPasswordAuth =
            usesSubsonicAuthType(serverType) && !!value.plainPasswordAuth;
          // Register the client cert with the native KeyManager before the
          // handshake so mTLS servers get it presented on this first request —
          // for both routes, since either may be the one we end up talking to.
          await syncSslClientCertificates({
            url: trimmedUrl,
            fallbackUrl,
            alias: mtlsAlias,
          });
          const existing = servers.find((s) => s.url === trimmedUrl);
          // `joel` on a server that already holds `Joel`'s data signs in as
          // `Joel`, or the session would open an empty storage scope.
          const username = existing
            ? sessionUsernameFor(
                { id: existing.id, type: serverType },
                trimmedUsername,
                allUsers
                  .filter((u) => u.serverId === existing.id)
                  .map((u) => u.username),
              )
            : trimmedUsername;
          const { options, activeUrl } = await authenticateWithFallback(
            serverType,
            trimmedUrl,
            fallbackUrl,
            username,
            trimmedPassword,
            headers,
            plainPasswordAuth,
          );
          // Narrowing or widening a share's scanned sub-path changes which files
          // belong to the library, so the index has to be reconciled. Flagged
          // here (pre-hydration) for the same reason the local branch does it:
          // the app layout re-opens the indexing gate once the store rehydrates.
          if (
            isNetworkShareType(serverType) &&
            existing &&
            (existing.libraryPath ?? "") !== (value.libraryPath?.trim() ?? "")
          ) {
            flagLocalRescanOnEntry();
          }
          const fallbackName = `${t("app.servers.defaultServer")} (${formatISO(new Date())})`;
          const server = addServer({
            name:
              existing?.name ??
              (serverType === "navidrome" ? "TnK Music" : fallbackName),
            url: trimmedUrl,
            type: serverType,
            libraryPath: isNetworkShareType(serverType)
              ? value.libraryPath?.trim() || undefined
              : undefined,
            mtlsAlias,
            fallbackUrl,
            // Empty (not undefined) when the user cleared every row, so
            // re-logging into a saved server drops its old headers.
            headers: headers ?? {},
            plainPasswordAuth,
          });
          // Persist the password only when the user opted in; passing undefined
          // clears any previously saved password for this server+user.
          addOrUpdateUser({
            serverId: server.id,
            username,
            password: saveCredentials ? trimmedPassword : undefined,
          });
          setCurrentServer(server.id);
          // `activeUrl` may be the fallback: the scope is keyed on serverId, so
          // which route we signed in through doesn't affect where state lives.
          login({
            serverId: server.id,
            url: activeUrl,
            username,
            password: trimmedPassword,
            ...options,
          });
          // Register the fallback origin as an iOS proxy upstream now that the
          // server is saved; without it, streaming over a self-signed fallback
          // fails silently under AVPlayer.
          await syncSslProxy();
        }
        toast.show({
          placement: "top",
          duration: TOAST_DURATION.default,
          render: () => (
            <Toast action="success">
              <ToastTitle>{t("app.shared.toastSuccessTitle")}</ToastTitle>
              <ToastDescription>
                {t("auth.login.loginSuccessMessage")}
              </ToastDescription>
            </Toast>
          ),
        });
      } catch (error) {
        // Untrusted TLS certificate: offer Trust-On-First-Use instead of a
        // generic error, so the user can inspect and accept a self-signed cert
        // and retry. Not reported to Sentry — it's an expected, recoverable
        // state for self-hosted servers.
        if (error instanceof SslUntrustedError) {
          setSslPromptUrl(error.url);
          return;
        }
        // Login failures never reach the axios interceptors (auth uses its own
        // bare client), so report them here — otherwise this whole class of bug
        // is invisible in Sentry. Tagged `auth` (not `api`) and without a
        // `backend` so the offline / server-unreachable gates in reportError
        // don't suppress it: during a fresh login the reachability probe hasn't
        // confirmed the not-yet-active server.
        reportError(error, {
          area: "auth",
          endpoint: `${value.type} login`,
          // Not just the HTTP status: a Subsonic server rejects over a 200 with
          // an error envelope, so the code it sent is the status that matters.
          status: loginFailureStatus(error),
          extra: {
            serverType: value.type,
            url: scrubUrl((value.url ?? "").trim()),
            hasResponse: axios.isAxiosError(error)
              ? !!error.response
              : undefined,
          },
        });
        toast.show({
          placement: "top",
          duration: TOAST_DURATION.default,
          render: () => (
            <Toast action="error">
              <ToastTitle>{t("app.shared.toastErrorTitle")}</ToastTitle>
              <ToastDescription>
                {axios.isAxiosError(error)
                  ? t("auth.login.loginErrorMessage")
                  : loginFailureMessage(error)}
              </ToastDescription>
            </Toast>
          ),
        });
      }
    },
  });

  useEffect(() => {
    if (params.username) {
      passwordRef.current?.focus();
    } else if (params.serverId) {
      usernameRef.current?.focus();
    }
  }, [params.serverId, params.username]);

  const selectServerType = useCallback(
    (next: ServerType) => {
      form.setFieldValue("type", next);
      if (next === "navidrome") {
        form.setFieldValue(
          "url",
          preselectedServer?.url || DEFAULT_NAVIDROME_URL,
        );
      } else {
        const protocols = protocolsForServerType(next);
        form.setFieldValue("url", (current) =>
          realignUrlProtocol(current, protocols),
        );
        form.setFieldValue("fallbackUrl", (current) =>
          isBlankUrlInput(current)
            ? current
            : realignUrlProtocol(current, protocols),
        );
      }
    },
    [form, preselectedServer?.url],
  );

  useEffect(() => {
    const onBackPress = () => {
      if (view === "library") {
        selectServerType("navidrome");
        setView("navidrome");
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [view, selectServerType]);

  return (
    <Box className="flex-1 bg-[#08080B]">
      <LoginBackground />
      <BottomGlow />
      {view === "navidrome" && (
        <Box
          className="absolute z-20"
          style={{
            top: insets.top + (Platform.OS === "android" ? 14 : 10),
            right: 24,
          }}
        >
          <ServerStatusIndicator
            size={22}
            color="#D1D5DB"
            icon="server"
            onPress={() => serverDetailsSheetRef.current?.present()}
          />
        </Box>
      )}
      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: view === "navidrome" ? "center" : "flex-start",
          paddingTop: insets.top + (view === "navidrome" ? 24 : 16),
          paddingBottom: insets.bottom + 24,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Box className="px-6 w-full max-w-[420px] self-center">
          {view === "navidrome" ? (
            /* ============================================================ */
            /* 1. NAVIDROME MINIMAL SIGN-IN VIEW                            */
            /* ============================================================ */
            <>
              {/* Branding Header */}
              <Box className="items-center mb-7">
                <Box className="relative items-center justify-center mb-4">
                  <LogoGlow size={160} />
                  <Logo width={64} height={64} />
                </Box>
                <Heading
                  size="2xl"
                  className="text-white font-bold text-3xl tracking-tight text-center"
                >
                  TnK Music
                </Heading>
              </Box>

              {/* Input Card with Subtle Electric Purple Border */}
              <Box className="rounded-[22px] border border-[#8B5CF6]/12 bg-[#0E0C15]/60 p-3.5 mb-5">
                {/* Username */}
                <form.Field name="username">
                  {(field) => (
                    <VStack className="mb-3">
                      <HStack
                        className={cn(
                          "h-14 bg-[#17171C] rounded-[18px] px-4 items-center border",
                          showFieldError(field)
                            ? "border-red-500"
                            : "border-white/[0.06]",
                        )}
                      >
                        <User size={20} color="#9CA3AF" />
                        <TextInput
                          ref={usernameRef}
                          value={field.state.value}
                          onChangeText={field.handleChange}
                          onBlur={() => handleFieldBlur(field)}
                          placeholder={t("auth.login.usernamePlaceholder", {
                            defaultValue: "Enter username",
                          })}
                          placeholderTextColor="#6B7280"
                          cursorColor="#8B5CF6"
                          selectionColor="rgba(139, 92, 246, 0.4)"
                          className="flex-1 ml-3 text-white text-base py-0"
                          autoCapitalize="none"
                          autoCorrect={false}
                          keyboardType="default"
                          textContentType="username"
                          returnKeyType="next"
                          onSubmitEditing={() => passwordRef.current?.focus()}
                        />
                      </HStack>
                      <FieldError field={field} />
                    </VStack>
                  )}
                </form.Field>

                {/* Password */}
                <form.Field name="password">
                  {(field) => (
                    <VStack>
                      <HStack
                        className={cn(
                          "h-14 bg-[#17171C] rounded-[18px] px-4 items-center border",
                          showFieldError(field)
                            ? "border-red-500"
                            : "border-white/[0.06]",
                        )}
                      >
                        <Lock size={20} color="#9CA3AF" />
                        <TextInput
                          ref={passwordRef}
                          value={field.state.value}
                          onChangeText={field.handleChange}
                          onBlur={() => handleFieldBlur(field)}
                          placeholder={t("auth.login.passwordPlaceholder", {
                            defaultValue: "Enter password",
                          })}
                          placeholderTextColor="#6B7280"
                          cursorColor="#8B5CF6"
                          selectionColor="rgba(139, 92, 246, 0.4)"
                          className="flex-1 ml-3 text-white text-base py-0"
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          textContentType="password"
                          returnKeyType="go"
                          onSubmitEditing={() => form.handleSubmit()}
                        />
                        <Pressable
                          onPress={() => setShowPassword((v) => !v)}
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                          className="p-1"
                          accessibilityRole="button"
                          accessibilityLabel={
                            showPassword
                              ? t("auth.login.hidePassword")
                              : t("auth.login.showPassword")
                          }
                        >
                          {showPassword ? (
                            <EyeOffIcon size={20} color="#9CA3AF" />
                          ) : (
                            <EyeIcon size={20} color="#9CA3AF" />
                          )}
                        </Pressable>
                      </HStack>
                      <FieldError field={field} />
                    </VStack>
                  )}
                </form.Field>
              </Box>

              {/* Sign In Button */}
              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(isSubmitting) => (
                  <FadeOutScaleDown
                    onPress={() => form.handleSubmit()}
                    disabled={isSubmitting}
                    className="w-full"
                    style={{
                      borderRadius: 30,
                      overflow: "hidden",
                      elevation: 2,
                    }}
                    testID="login-submit-button"
                  >
                    <LinearGradient
                      colors={["#8B5CF6", "#7C3AED"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={{
                        height: 56,
                        borderRadius: 30,
                        overflow: "hidden",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {isSubmitting ? (
                        <Spinner color="#FFFFFF" />
                      ) : (
                        <HStack
                          style={{
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text className="text-white font-bold text-base mr-2">
                            {t("auth.login.signIn", {
                              defaultValue: "Sign in",
                            })}
                          </Text>
                          <ArrowRight
                            size={20}
                            color="#FFFFFF"
                            strokeWidth={2.5}
                          />
                        </HStack>
                      )}
                    </LinearGradient>
                  </FadeOutScaleDown>
                )}
              </form.Subscribe>

              {/* Request Access / Sign Up Link */}
              <FadeOutScaleDown
                onPress={() => router.push("/(auth)/register")}
                className="items-center mt-5 py-2.5"
                testID="login-register-link"
              >
                <HStack className="items-center justify-center">
                  <Text className="text-[#9CA3AF] text-sm mr-1.5">
                    {t("auth.register.noAccount", {
                      defaultValue: "Don't have an account?",
                    })}
                  </Text>
                  <Text className="text-[#C4B5FD] text-sm font-semibold underline">
                    {t("auth.register.requestAccess", {
                      defaultValue: "Request Access",
                    })}
                  </Text>
                </HStack>
              </FadeOutScaleDown>
            </>
          ) : (
            /* ============================================================ */
            /* 2. MY LIBRARY VIEW (Local / SMB / WebDAV)                    */
            /* ============================================================ */
            <>
              {/* Header with Back Button */}
              <HStack className="items-center mb-6">
                <FadeOutScaleDown
                  onPress={() => {
                    selectServerType("navidrome");
                    setView("navidrome");
                  }}
                  className="w-10 h-10 rounded-full bg-primary-700/80 items-center justify-center mr-3.5 border border-primary-600"
                  testID="login-back-button"
                >
                  <ArrowLeft size={20} color="white" />
                </FadeOutScaleDown>
                <VStack className="flex-1">
                  <Heading size="lg" className="text-white font-bold">
                    {t("auth.login.serverTypeLibrary")}
                  </Heading>
                  <Text className="text-primary-100 text-xs mt-0.5">
                    {t("auth.login.myLibrarySubtitle")}
                  </Text>
                </VStack>
              </HStack>

              {/* Library Sub-Tabs (This device / SMB / WebDAV) */}
              <form.Subscribe selector={(state) => state.values.type}>
                {(type) => (
                  <HStack className="rounded-xl bg-primary-700/70 p-1 mb-5 border border-primary-600">
                    {libraryTabs.map((tab) => {
                      const active = type === tab.value;
                      return (
                        <FadeOutScaleDown
                          key={tab.value}
                          onPress={() => selectServerType(tab.value)}
                          className="flex-1"
                        >
                          <Box
                            className={cn(
                              "items-center justify-center py-2.5 px-2 rounded-lg",
                              active
                                ? "bg-purple-500 shadow-sm"
                                : "bg-transparent",
                            )}
                          >
                            <Text
                              className={cn(
                                "text-xs font-bold",
                                active ? "text-white" : "text-primary-100",
                              )}
                              numberOfLines={1}
                            >
                              {tab.label}
                            </Text>
                          </Box>
                        </FadeOutScaleDown>
                      );
                    })}
                  </HStack>
                )}
              </form.Subscribe>

              {/* Form Body for Library */}
              <form.Subscribe selector={(state) => state.values.type}>
                {(type) =>
                  type === "local" ? (
                    <form.Field name="paths">
                      {(field) => (
                        <LocalPathsField
                          value={field.state.value}
                          onChange={field.handleChange}
                        />
                      )}
                    </form.Field>
                  ) : (
                    <>
                      <form.Field name="url">
                        {(field) => (
                          <FormControl
                            isInvalid={showFieldError(field)}
                            isDisabled={false}
                            isReadOnly={false}
                            isRequired={false}
                            className="mb-2 mt-0"
                          >
                            <Input className="border border-primary-600 bg-primary-600 data-[focus=true]:border-purple-500 data-[invalid=true]:border-red-500 rounded-md px-6 py-2">
                              <UrlInputField
                                value={field.state.value}
                                onChangeText={field.handleChange}
                                onBlur={() => handleFieldBlur(field)}
                                protocols={protocolsForServerType(type)}
                                placeholder={
                                  type === "smb"
                                    ? t("auth.login.smbUrlPlaceholder")
                                    : t("auth.login.urlPlaceholder")
                                }
                              />
                            </Input>
                            <FieldError field={field} />
                            {field.state.value.startsWith("http://") && (
                              <Text className="text-amber-400 text-xs mt-1">
                                Unencrypted HTTP: Passwords travel in cleartext.
                                Use HTTPS when available.
                              </Text>
                            )}
                          </FormControl>
                        )}
                      </form.Field>
                      {isNetworkShareType(type) && (
                        <form.Field name="libraryPath">
                          {(field) => <LibraryPathField field={field} />}
                        </form.Field>
                      )}
                      <form.Field name="username">
                        {(field) => (
                          <FormControl
                            isInvalid={showFieldError(field)}
                            size="md"
                            isDisabled={false}
                            isReadOnly={false}
                            isRequired={false}
                            className="my-2"
                          >
                            <Input className="border border-primary-600 bg-primary-600 data-[focus=true]:border-purple-500 data-[invalid=true]:border-red-500 rounded-md px-6 py-2">
                              <InputField
                                disableFullscreenUI
                                ref={usernameRef}
                                value={field.state.value}
                                onChangeText={field.handleChange}
                                onBlur={() => handleFieldBlur(field)}
                                className="text-md text-white"
                                placeholder={t(
                                  "auth.login.usernamePlaceholder",
                                )}
                                autoCapitalize="none"
                                textContentType="username"
                                returnKeyType="next"
                                onSubmitEditing={() =>
                                  passwordRef.current?.focus()
                                }
                              />
                            </Input>
                            <FieldError field={field} />
                          </FormControl>
                        )}
                      </form.Field>
                      <form.Field name="password">
                        {(field) => (
                          <FormControl
                            isInvalid={showFieldError(field)}
                            size="md"
                            isDisabled={false}
                            isReadOnly={false}
                            isRequired={false}
                            className="my-2"
                          >
                            <Input className="border border-primary-600 bg-primary-600 data-[focus=true]:border-purple-500 data-[invalid=true]:border-red-500 rounded-md px-6 py-2">
                              <InputField
                                disableFullscreenUI
                                ref={passwordRef}
                                value={field.state.value}
                                onChangeText={field.handleChange}
                                onBlur={() => handleFieldBlur(field)}
                                className="text-md text-white"
                                placeholder={t(
                                  "auth.login.passwordPlaceholder",
                                )}
                                secureTextEntry={!showPassword}
                                autoCapitalize="none"
                                textContentType="password"
                                returnKeyType="go"
                                onSubmitEditing={() => form.handleSubmit()}
                              />
                              <InputSlot>
                                <Pressable
                                  onPress={() => setShowPassword((v) => !v)}
                                  accessibilityRole="button"
                                  accessibilityLabel={
                                    showPassword
                                      ? t("auth.login.hidePassword")
                                      : t("auth.login.showPassword")
                                  }
                                >
                                  {showPassword ? (
                                    <EyeOffIcon size={20} color={white} />
                                  ) : (
                                    <EyeIcon size={20} color={white} />
                                  )}
                                </Pressable>
                              </InputSlot>
                            </Input>
                            <FieldError field={field} />
                          </FormControl>
                        )}
                      </form.Field>
                      <Checkbox
                        value="save-credentials"
                        isChecked={saveCredentials}
                        onChange={setSaveCredentials}
                        className="my-2"
                      >
                        <CheckboxIndicator className="border-primary-100 data-[checked=true]:bg-purple-500 data-[checked=true]:border-purple-500">
                          <CheckboxIcon as={CheckIcon} />
                        </CheckboxIndicator>
                        <CheckboxLabel className="text-primary-100">
                          {t("auth.login.saveCredentials")}
                        </CheckboxLabel>
                      </Checkbox>
                      <AdvancedSettingsSection>
                        <form.Field name="fallbackUrl">
                          {(field) => (
                            <FallbackUrlField
                              field={field}
                              protocols={protocolsForServerType(type)}
                              placeholder={
                                type === "smb"
                                  ? t("auth.login.smbFallbackUrlPlaceholder")
                                  : t("auth.login.fallbackUrlPlaceholder")
                              }
                            />
                          )}
                        </form.Field>
                        {speaksHttpType(type) && (
                          <form.Field name="headers">
                            {(field) => (
                              <CustomHeadersField
                                value={field.state.value}
                                onChange={field.handleChange}
                              />
                            )}
                          </form.Field>
                        )}
                        {speaksHttpType(type) &&
                          Platform.OS === "android" &&
                          isSslTrustAvailable() && (
                            <form.Field name="mtlsAlias">
                              {(field) => (
                                <form.Subscribe
                                  selector={(state) => state.values.url}
                                >
                                  {(url) => (
                                    <ClientCertificateField
                                      value={field.state.value || undefined}
                                      host={hostnameFromUrl(url ?? "")}
                                      onChange={(alias) =>
                                        field.handleChange(alias ?? "")
                                      }
                                    />
                                  )}
                                </form.Subscribe>
                              )}
                            </form.Field>
                          )}
                        {usesSubsonicAuthType(type) && (
                          <form.Field name="plainPasswordAuth">
                            {(field) => (
                              <PlainPasswordAuthField
                                value={field.state.value}
                                onChange={field.handleChange}
                              />
                            )}
                          </form.Field>
                        )}
                      </AdvancedSettingsSection>
                    </>
                  )
                }
              </form.Subscribe>

              {/* Submit Button for Library */}
              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(isSubmitting) => (
                  <FadeOutScaleDown
                    onPress={() => {
                      form.handleSubmit();
                    }}
                    disabled={isSubmitting}
                    className="w-full mt-5"
                  >
                    <LinearGradient
                      colors={["#8B5CF6", "#7C3AED"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      className="h-14 rounded-full flex-row items-center justify-center shadow-lg shadow-purple-500/30"
                    >
                      {isSubmitting ? (
                        <Spinner color="#FFFFFF" />
                      ) : (
                        <Text className="text-white font-bold text-base">
                          {t("auth.login.login")}
                        </Text>
                      )}
                    </LinearGradient>
                  </FadeOutScaleDown>
                )}
              </form.Subscribe>

              {/* Back to Sign in link */}
              <FadeOutScaleDown
                onPress={() => {
                  selectServerType("navidrome");
                  setView("navidrome");
                }}
                className="items-center mt-6 py-2"
              >
                <Text className="text-[#C4B5FD] text-sm font-medium">
                  {t("auth.login.backToSignIn", {
                    defaultValue: "Back to Sign in",
                  })}
                </Text>
              </FadeOutScaleDown>

              {/* Local setup help */}
              <form.Subscribe selector={(state) => state.values.type}>
                {(type) =>
                  type === "local" ? (
                    <FadeOutScaleDown
                      onPress={() => setShowLocalInfo(true)}
                      className="mt-3 mb-4"
                    >
                      <Text className="text-primary-100 text-center text-sm">
                        {t("auth.login.localSetupHelp")}
                      </Text>
                    </FadeOutScaleDown>
                  ) : null
                }
              </form.Subscribe>
            </>
          )}
        </Box>
      </KeyboardAwareScrollView>
      <LocalLibraryInfoDialog
        isOpen={showLocalInfo}
        onClose={() => setShowLocalInfo(false)}
      />
      <CertificateTrustDialog
        isOpen={sslPromptUrl != null}
        url={sslPromptUrl}
        onClose={() => setSslPromptUrl(null)}
        onTrusted={async (hostname, fingerprint) => {
          await trustCertificate(hostname, fingerprint);
          // iOS: (re)start the loopback proxy so AVPlayer can reach the now
          // trusted host. No-op on Android, where trust is global.
          await syncSslProxy();
          setSslPromptUrl(null);
          // Retry the login now that the certificate is trusted.
          form.handleSubmit();
        }}
      />
      <ServerConnectionDetailsSheet sheetRef={serverDetailsSheetRef} />
    </Box>
  );
}
