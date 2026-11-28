import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import ArrowLeft from "lucide-react-native/dist/esm/icons/arrow-left.mjs";
import ArrowRight from "lucide-react-native/dist/esm/icons/arrow-right.mjs";
import CircleCheck from "lucide-react-native/dist/esm/icons/circle-check.mjs";
import EyeIcon from "lucide-react-native/dist/esm/icons/eye.mjs";
import EyeOffIcon from "lucide-react-native/dist/esm/icons/eye-off.mjs";
import Lock from "lucide-react-native/dist/esm/icons/lock.mjs";
import Mail from "lucide-react-native/dist/esm/icons/mail.mjs";
import MessageSquare from "lucide-react-native/dist/esm/icons/message-square.mjs";
import User from "lucide-react-native/dist/esm/icons/user.mjs";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Platform, TextInput } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import Logo from "@/assets/images/logo.svg";
import FadeOutScaleDown from "@/components/FadeOutScaleDown";
import LoginBackground from "@/components/LoginBackground";
import { Box } from "@/components/ui/box";
import { Heading } from "@/components/ui/heading";
import { HStack } from "@/components/ui/hstack";
import { Pressable } from "@/components/ui/pressable";
import { Spinner } from "@/components/ui/spinner";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import {
  getUtf8ByteLength,
  MAX_MESSAGE_LENGTH,
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  RegistrationApiError,
  type RegistrationSuccessResponse,
  registerApplicant,
  validateRegistrationInput,
} from "@/services/auth/registration";
import { cn } from "@/utils/tailwind";

function LogoGlow({ size = 140 }: { size?: number }) {
  return (
    <Box
      pointerEvents="none"
      className="absolute items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size} viewBox="0 0 160 160">
        <Defs>
          <RadialGradient id="registerLogoGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.45" />
            <Stop offset="45%" stopColor="#8B5CF6" stopOpacity="0.15" />
            <Stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="80" cy="80" r="80" fill="url(#registerLogoGlow)" />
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
          <RadialGradient id="registerBottomGlow" cx="50%" cy="100%" r="70%">
            <Stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.25" />
            <Stop offset="60%" stopColor="#8B5CF6" stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#8B5CF6" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="200" cy="200" r="200" fill="url(#registerBottomGlow)" />
      </Svg>
    </Box>
  );
}

export default function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Form State (strictly component memory, never saved to storage)
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successResult, setSuccessResult] =
    useState<RegistrationSuccessResponse | null>(null);

  // Field Refs for next/tab progression
  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);
  const messageRef = useRef<TextInput>(null);

  const passwordBytes = useMemo(() => getUtf8ByteLength(password), [password]);
  const isPasswordOverByteLimit = passwordBytes > MAX_PASSWORD_BYTES;

  const handleSubmit = useCallback(async () => {
    Keyboard.dismiss();
    setErrorMessage(null);

    const inputData = {
      preferred_username: username,
      email,
      password,
      confirm_password: confirmPassword,
      message: message.trim() ? message.trim() : undefined,
    };

    const validation = validateRegistrationInput(inputData);
    if (!validation.isValid) {
      setFieldErrors(validation.errors as Record<string, string>);
      const firstError = Object.values(validation.errors)[0];
      setErrorMessage(firstError || "Please check the highlighted fields.");
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await registerApplicant(inputData);
      // Clear sensitive password state immediately upon success
      setPassword("");
      setConfirmPassword("");
      setSuccessResult(response);
    } catch (err: unknown) {
      if (err instanceof RegistrationApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("An unexpected error occurred. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [username, email, password, confirmPassword, message]);

  // =========================================================================
  // SUCCESS CONFIRMATION VIEW
  // =========================================================================
  if (successResult) {
    return (
      <Box className="flex-1 bg-[#08080B]">
        <LoginBackground />
        <BottomGlow />

        <KeyboardAwareScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
            paddingLeft: insets.left + 20,
            paddingRight: insets.right + 20,
          }}
          showsVerticalScrollIndicator={false}
        >
          <Box className="w-full max-w-[420px] self-center">
            {/* Success Icon with Glow */}
            <Box className="items-center mb-6">
              <Box className="w-20 h-20 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 items-center justify-center mb-4">
                <CircleCheck size={44} color="#A78BFA" strokeWidth={2.2} />
              </Box>
              <Heading
                size="2xl"
                className="text-white font-bold text-2xl text-center"
              >
                {t("auth.register.successTitle", {
                  defaultValue: "Request Received!",
                })}
              </Heading>
              <Text className="text-[#9CA3AF] text-sm text-center mt-1.5 px-2">
                {t("auth.register.successSubtitle", {
                  defaultValue:
                    "Your application for TnK Music access has been submitted for administrator review.",
                })}
              </Text>
            </Box>

            {/* Details Summary Card */}
            <Box className="rounded-[22px] border border-[#8B5CF6]/20 bg-[#0E0C15]/80 p-5 mb-6">
              <VStack className="space-y-4">
                {/* Username */}
                <Box>
                  <Text className="text-[#9CA3AF] text-xs uppercase tracking-wider font-semibold mb-1">
                    {t("auth.register.usernameLabel", {
                      defaultValue: "Preferred Username",
                    })}
                  </Text>
                  <Text className="text-white text-base font-bold">
                    @{username.trim()}
                  </Text>
                </Box>

                {/* Email */}
                <Box>
                  <Text className="text-[#9CA3AF] text-xs uppercase tracking-wider font-semibold mb-1">
                    {t("auth.register.emailLabel", { defaultValue: "Email" })}
                  </Text>
                  <Text className="text-white text-base">{email.trim()}</Text>
                </Box>

                {/* Status Badge */}
                <Box>
                  <Text className="text-[#9CA3AF] text-xs uppercase tracking-wider font-semibold mb-1">
                    {t("auth.register.statusLabel", { defaultValue: "Status" })}
                  </Text>
                  <HStack className="items-center">
                    <Box className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30">
                      <Text className="text-amber-400 text-xs font-semibold">
                        {t("auth.register.statusPending", {
                          defaultValue: "Pending Approval",
                        })}
                      </Text>
                    </Box>
                  </HStack>
                </Box>

                <Box className="h-[1px] bg-white/[0.06] my-1" />

                {/* What's next note */}
                <VStack className="space-y-2">
                  <Text className="text-white text-sm font-semibold">
                    {t("auth.register.nextStepsTitle", {
                      defaultValue: "What happens next?",
                    })}
                  </Text>
                  <Text className="text-[#9CA3AF] text-xs leading-5">
                    •{" "}
                    {t("auth.register.nextStep1", {
                      defaultValue:
                        "A confirmation email with your request status link has been sent to your email address.",
                    })}
                  </Text>
                  <Text className="text-[#9CA3AF] text-xs leading-5">
                    •{" "}
                    {t("auth.register.nextStep2", {
                      defaultValue:
                        "The administrator must create your account on the music server before approving access.",
                    })}
                  </Text>
                  <Text className="text-[#9CA3AF] text-xs leading-5">
                    •{" "}
                    {t("auth.register.nextStep3", {
                      defaultValue:
                        "Once approved, you will receive an email and can sign in directly using your approved credentials.",
                    })}
                  </Text>
                </VStack>
              </VStack>
            </Box>

            {/* Return to Sign In Button */}
            <FadeOutScaleDown
              onPress={() => router.replace("/(auth)/login")}
              className="w-full"
              style={{ borderRadius: 30, overflow: "hidden" }}
              testID="register-return-signin-button"
            >
              <LinearGradient
                colors={["#8B5CF6", "#7C3AED"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={{
                  height: 56,
                  borderRadius: 30,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text className="text-white font-bold text-base mr-2">
                  {t("auth.register.backToSignIn", {
                    defaultValue: "Return to Sign In",
                  })}
                </Text>
                <ArrowRight size={20} color="#FFFFFF" strokeWidth={2.5} />
              </LinearGradient>
            </FadeOutScaleDown>
          </Box>
        </KeyboardAwareScrollView>
      </Box>
    );
  }

  // =========================================================================
  // REGISTRATION FORM VIEW
  // =========================================================================
  return (
    <Box className="flex-1 bg-[#08080B]">
      <LoginBackground />
      <BottomGlow />

      <KeyboardAwareScrollView
        bottomOffset={24}
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "flex-start",
          paddingTop: insets.top + (Platform.OS === "android" ? 16 : 10),
          paddingBottom: insets.bottom + 24,
          paddingLeft: insets.left + 20,
          paddingRight: insets.right + 20,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Box className="w-full max-w-[420px] self-center">
          {/* Top Bar: Back Button */}
          <HStack className="items-center mb-4">
            <FadeOutScaleDown
              onPress={() => router.back()}
              className="w-10 h-10 rounded-full bg-[#17171C] items-center justify-center border border-white/[0.06]"
              testID="register-back-button"
            >
              <ArrowLeft size={20} color="#FFFFFF" />
            </FadeOutScaleDown>
          </HStack>

          {/* Branding Header */}
          <Box className="items-center mb-6">
            <Box className="relative items-center justify-center mb-3">
              <LogoGlow size={130} />
              <Logo width={48} height={48} />
            </Box>
            <Heading
              size="2xl"
              className="text-white font-bold text-2xl tracking-tight text-center"
            >
              {t("auth.register.header", { defaultValue: "Request Access" })}
            </Heading>
            <Text className="text-[#9CA3AF] text-xs text-center mt-1 px-4">
              {t("auth.register.subheader", {
                defaultValue:
                  "Apply for a music listener account on the TnK Music server.",
              })}
            </Text>
          </Box>

          {/* General Error Banner */}
          {errorMessage && (
            <Box
              className="rounded-[16px] bg-red-500/10 border border-red-500/30 p-3.5 mb-4"
              testID="register-error-banner"
            >
              <Text className="text-red-400 text-xs font-medium text-center">
                {errorMessage}
              </Text>
            </Box>
          )}

          {/* Registration Input Card */}
          <Box className="rounded-[22px] border border-[#8B5CF6]/12 bg-[#0E0C15]/60 p-4 mb-5">
            {/* Preferred Username */}
            <VStack className="mb-3.5">
              <Text className="text-[#9CA3AF] text-xs font-semibold uppercase mb-1.5 ml-1">
                {t("auth.register.usernameLabel", {
                  defaultValue: "Preferred Username *",
                })}
              </Text>
              <HStack
                className={cn(
                  "h-14 bg-[#17171C] rounded-[18px] px-4 items-center border",
                  fieldErrors.preferred_username
                    ? "border-red-500"
                    : "border-white/[0.06]",
                )}
              >
                <User size={20} color="#9CA3AF" />
                <TextInput
                  value={username}
                  onChangeText={(val) => {
                    setUsername(val);
                    if (fieldErrors.preferred_username) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        preferred_username: "",
                      }));
                    }
                  }}
                  placeholder={t("auth.register.usernamePlaceholder", {
                    defaultValue: "e.g. musiclover",
                  })}
                  placeholderTextColor="#6B7280"
                  cursorColor="#8B5CF6"
                  selectionColor="rgba(139, 92, 246, 0.4)"
                  className="flex-1 ml-3 text-white text-base py-0"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="username"
                  returnKeyType="next"
                  editable={!isSubmitting}
                  onSubmitEditing={() => emailRef.current?.focus()}
                  testID="register-username-input"
                />
              </HStack>
              {fieldErrors.preferred_username ? (
                <Text className="text-red-400 text-xs mt-1 ml-1">
                  {fieldErrors.preferred_username}
                </Text>
              ) : (
                <Text className="text-[#6B7280] text-[11px] mt-1 ml-1">
                  {t("auth.register.usernameHint", {
                    defaultValue:
                      "3–30 characters: letters, numbers, hyphens, underscores, dots",
                  })}
                </Text>
              )}
            </VStack>

            {/* Email Address */}
            <VStack className="mb-3.5">
              <Text className="text-[#9CA3AF] text-xs font-semibold uppercase mb-1.5 ml-1">
                {t("auth.register.emailLabel", {
                  defaultValue: "Email Address *",
                })}
              </Text>
              <HStack
                className={cn(
                  "h-14 bg-[#17171C] rounded-[18px] px-4 items-center border",
                  fieldErrors.email ? "border-red-500" : "border-white/[0.06]",
                )}
              >
                <Mail size={20} color="#9CA3AF" />
                <TextInput
                  ref={emailRef}
                  value={email}
                  onChangeText={(val) => {
                    setEmail(val);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: "" }));
                    }
                  }}
                  placeholder={t("auth.register.emailPlaceholder", {
                    defaultValue: "name@example.com",
                  })}
                  placeholderTextColor="#6B7280"
                  cursorColor="#8B5CF6"
                  selectionColor="rgba(139, 92, 246, 0.4)"
                  className="flex-1 ml-3 text-white text-base py-0"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="emailAddress"
                  returnKeyType="next"
                  editable={!isSubmitting}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  testID="register-email-input"
                />
              </HStack>
              {fieldErrors.email && (
                <Text className="text-red-400 text-xs mt-1 ml-1">
                  {fieldErrors.email}
                </Text>
              )}
            </VStack>

            {/* Password */}
            <VStack className="mb-3.5">
              <HStack className="justify-between items-center mb-1.5 ml-1 mr-1">
                <Text className="text-[#9CA3AF] text-xs font-semibold uppercase">
                  {t("auth.register.passwordLabel", {
                    defaultValue: "Password *",
                  })}
                </Text>
                {password.length > 0 && (
                  <Text
                    className={cn(
                      "text-[11px]",
                      isPasswordOverByteLimit
                        ? "text-red-400 font-bold"
                        : "text-[#6B7280]",
                    )}
                  >
                    {passwordBytes}/{MAX_PASSWORD_BYTES} bytes
                  </Text>
                )}
              </HStack>
              <HStack
                className={cn(
                  "h-14 bg-[#17171C] rounded-[18px] px-4 items-center border",
                  fieldErrors.password || isPasswordOverByteLimit
                    ? "border-red-500"
                    : "border-white/[0.06]",
                )}
              >
                <Lock size={20} color="#9CA3AF" />
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: "" }));
                    }
                  }}
                  placeholder={t("auth.register.passwordPlaceholder", {
                    defaultValue: `Min. ${MIN_PASSWORD_LENGTH} chars (max ${MAX_PASSWORD_BYTES} bytes)`,
                  })}
                  placeholderTextColor="#6B7280"
                  cursorColor="#8B5CF6"
                  selectionColor="rgba(139, 92, 246, 0.4)"
                  className="flex-1 ml-3 text-white text-base py-0"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="newPassword"
                  returnKeyType="next"
                  editable={!isSubmitting}
                  onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                  testID="register-password-input"
                />
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  className="p-1"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword
                      ? t("auth.login.hidePassword", {
                          defaultValue: "Hide password",
                        })
                      : t("auth.login.showPassword", {
                          defaultValue: "Show password",
                        })
                  }
                >
                  {showPassword ? (
                    <EyeOffIcon size={20} color="#9CA3AF" />
                  ) : (
                    <EyeIcon size={20} color="#9CA3AF" />
                  )}
                </Pressable>
              </HStack>
              {fieldErrors.password ? (
                <Text className="text-red-400 text-xs mt-1 ml-1">
                  {fieldErrors.password}
                </Text>
              ) : isPasswordOverByteLimit ? (
                <Text className="text-red-400 text-xs mt-1 ml-1">
                  {t("auth.register.passwordByteWarning", {
                    defaultValue: `Password exceeds ${MAX_PASSWORD_BYTES} UTF-8 bytes for server compatibility (${passwordBytes} bytes).`,
                  })}
                </Text>
              ) : (
                <Text className="text-[#6B7280] text-[11px] mt-1 ml-1">
                  {t("auth.register.passwordHint", {
                    defaultValue: "At least 8 characters, up to 72 UTF-8 bytes",
                  })}
                </Text>
              )}
            </VStack>

            {/* Confirm Password */}
            <VStack className="mb-3.5">
              <Text className="text-[#9CA3AF] text-xs font-semibold uppercase mb-1.5 ml-1">
                {t("auth.register.confirmPasswordLabel", {
                  defaultValue: "Confirm Password *",
                })}
              </Text>
              <HStack
                className={cn(
                  "h-14 bg-[#17171C] rounded-[18px] px-4 items-center border",
                  fieldErrors.confirm_password
                    ? "border-red-500"
                    : "border-white/[0.06]",
                )}
              >
                <Lock size={20} color="#9CA3AF" />
                <TextInput
                  ref={confirmPasswordRef}
                  value={confirmPassword}
                  onChangeText={(val) => {
                    setConfirmPassword(val);
                    if (fieldErrors.confirm_password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        confirm_password: "",
                      }));
                    }
                  }}
                  placeholder={t("auth.register.confirmPasswordPlaceholder", {
                    defaultValue: "Re-enter password",
                  })}
                  placeholderTextColor="#6B7280"
                  cursorColor="#8B5CF6"
                  selectionColor="rgba(139, 92, 246, 0.4)"
                  className="flex-1 ml-3 text-white text-base py-0"
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="newPassword"
                  returnKeyType="next"
                  editable={!isSubmitting}
                  onSubmitEditing={() => messageRef.current?.focus()}
                  testID="register-confirm-password-input"
                />
                <Pressable
                  onPress={() => setShowConfirmPassword((v) => !v)}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                  className="p-1"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showConfirmPassword
                      ? t("auth.login.hidePassword", {
                          defaultValue: "Hide password",
                        })
                      : t("auth.login.showPassword", {
                          defaultValue: "Show password",
                        })
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOffIcon size={20} color="#9CA3AF" />
                  ) : (
                    <EyeIcon size={20} color="#9CA3AF" />
                  )}
                </Pressable>
              </HStack>
              {fieldErrors.confirm_password && (
                <Text className="text-red-400 text-xs mt-1 ml-1">
                  {fieldErrors.confirm_password}
                </Text>
              )}
            </VStack>

            {/* Optional Message */}
            <VStack className="mb-1">
              <HStack className="justify-between items-center mb-1.5 ml-1 mr-1">
                <Text className="text-[#9CA3AF] text-xs font-semibold uppercase">
                  {t("auth.register.messageLabel", {
                    defaultValue: "Note for Admin (Optional)",
                  })}
                </Text>
                <Text className="text-[#6B7280] text-[11px]">
                  {message.length}/{MAX_MESSAGE_LENGTH}
                </Text>
              </HStack>
              <HStack
                className={cn(
                  "min-h-[84px] bg-[#17171C] rounded-[18px] px-4 py-3 items-start border",
                  fieldErrors.message
                    ? "border-red-500"
                    : "border-white/[0.06]",
                )}
              >
                <MessageSquare
                  size={18}
                  color="#9CA3AF"
                  style={{ marginTop: 2 }}
                />
                <TextInput
                  ref={messageRef}
                  value={message}
                  onChangeText={(val) => {
                    setMessage(val);
                    if (fieldErrors.message) {
                      setFieldErrors((prev) => ({ ...prev, message: "" }));
                    }
                  }}
                  placeholder={t("auth.register.messagePlaceholder", {
                    defaultValue:
                      "Optional note for the administrator (e.g. why you'd like access)...",
                  })}
                  placeholderTextColor="#6B7280"
                  cursorColor="#8B5CF6"
                  selectionColor="rgba(139, 92, 246, 0.4)"
                  className="flex-1 ml-3 text-white text-sm py-0"
                  multiline={true}
                  numberOfLines={3}
                  maxLength={MAX_MESSAGE_LENGTH}
                  editable={!isSubmitting}
                  testID="register-message-input"
                />
              </HStack>
              {fieldErrors.message && (
                <Text className="text-red-400 text-xs mt-1 ml-1">
                  {fieldErrors.message}
                </Text>
              )}
            </VStack>
          </Box>

          {/* Submit Request Button */}
          <FadeOutScaleDown
            onPress={handleSubmit}
            disabled={isSubmitting || isPasswordOverByteLimit}
            className="w-full mb-4"
            style={{
              borderRadius: 30,
              overflow: "hidden",
              elevation: 2,
              opacity: isSubmitting || isPasswordOverByteLimit ? 0.7 : 1,
            }}
            testID="register-submit-button"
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
                  style={{ alignItems: "center", justifyContent: "center" }}
                >
                  <Text className="text-white font-bold text-base mr-2">
                    {t("auth.register.submit", {
                      defaultValue: "Submit Request",
                    })}
                  </Text>
                  <ArrowRight size={20} color="#FFFFFF" strokeWidth={2.5} />
                </HStack>
              )}
            </LinearGradient>
          </FadeOutScaleDown>

          {/* Return to Sign In Link */}
          <FadeOutScaleDown
            onPress={() => router.replace("/(auth)/login")}
            className="items-center py-3"
            testID="register-signin-link"
          >
            <HStack className="items-center justify-center">
              <Text className="text-[#9CA3AF] text-sm mr-1.5">
                {t("auth.register.hasAccountPrefix", {
                  defaultValue: "Already have an account?",
                })}
              </Text>
              <Text className="text-[#C4B5FD] text-sm font-semibold underline">
                {t("auth.login.signIn", { defaultValue: "Sign in" })}
              </Text>
            </HStack>
          </FadeOutScaleDown>
        </Box>
      </KeyboardAwareScrollView>
    </Box>
  );
}
