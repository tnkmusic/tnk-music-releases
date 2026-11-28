import React from "react";
import { ScrollView, TextInput, TouchableOpacity, View } from "react-native";
import TestRenderer, { act } from "react-test-renderer";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
  }),
}));

const mockMemStorage = new Map<string, string>();
jest.mock("@/config/storage", () => ({
  storage: {
    set: (k: string, v: string) => mockMemStorage.set(k, v),
    getString: (k: string) => mockMemStorage.get(k) ?? null,
    remove: (k: string) => mockMemStorage.delete(k),
  },
  zustandStorage: {
    setItem: (k: string, v: string) => mockMemStorage.set(k, v),
    getItem: (k: string) => mockMemStorage.get(k) ?? null,
    removeItem: (k: string) => mockMemStorage.delete(k),
  },
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, opts?: { defaultValue?: string }) =>
      opts?.defaultValue || key,
  }),
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 40, bottom: 20, left: 0, right: 0 }),
}));

jest.mock("react-native-keyboard-controller", () => {
  const React = require("react");
  const { ScrollView } = require("react-native");
  return {
    KeyboardAwareScrollView: (props: any) =>
      React.createElement(ScrollView, props, props.children),
  };
});

jest.mock("@/components/ui/box", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    Box: (props: any) => React.createElement(View, props, props.children),
  };
});
jest.mock("@/components/ui/hstack", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    HStack: (props: any) => React.createElement(View, props, props.children),
  };
});
jest.mock("@/components/ui/vstack", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    VStack: (props: any) => React.createElement(View, props, props.children),
  };
});
jest.mock("@/components/ui/text", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return {
    Text: (props: any) => React.createElement(Text, props, props.children),
  };
});
jest.mock("@/components/ui/heading", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return {
    Heading: (props: any) => React.createElement(Text, props, props.children),
  };
});
jest.mock("@/components/ui/pressable", () => {
  const React = require("react");
  const { TouchableOpacity } = require("react-native");
  return {
    Pressable: (props: any) =>
      React.createElement(TouchableOpacity, props, props.children),
  };
});
jest.mock("@/components/ui/spinner", () => {
  const React = require("react");
  const { ActivityIndicator } = require("react-native");
  return {
    Spinner: (props: any) => React.createElement(ActivityIndicator, props),
  };
});

jest.mock("@/components/FadeOutScaleDown", () => {
  const React = require("react");
  const { TouchableOpacity } = require("react-native");
  return (props: any) =>
    React.createElement(TouchableOpacity, props, props.children);
});

jest.mock("@/components/LoginBackground", () => "LoginBackground");
jest.mock("@/assets/images/logo.svg", () => "Logo");

jest.mock("expo-linear-gradient", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    LinearGradient: (props: any) =>
      React.createElement(View, props, props.children),
  };
});

jest.mock("react-native-svg", () => {
  const React = require("react");
  const { View } = require("react-native");
  return {
    __esModule: true,
    default: (props: any) => React.createElement(View, props, props.children),
    Svg: (props: any) => React.createElement(View, props, props.children),
    Circle: (props: any) => React.createElement(View, props, props.children),
    Defs: (props: any) => React.createElement(View, props, props.children),
    RadialGradient: (props: any) =>
      React.createElement(View, props, props.children),
    Stop: (props: any) => React.createElement(View, props, props.children),
  };
});

jest.mock(
  "lucide-react-native/dist/esm/icons/arrow-left.mjs",
  () => "ArrowLeft",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/arrow-right.mjs",
  () => "ArrowRight",
);
jest.mock(
  "lucide-react-native/dist/esm/icons/circle-check.mjs",
  () => "CircleCheck",
);
jest.mock("lucide-react-native/dist/esm/icons/eye.mjs", () => "Eye");
jest.mock("lucide-react-native/dist/esm/icons/eye-off.mjs", () => "EyeOff");
jest.mock("lucide-react-native/dist/esm/icons/lock.mjs", () => "Lock");
jest.mock("lucide-react-native/dist/esm/icons/mail.mjs", () => "Mail");
jest.mock(
  "lucide-react-native/dist/esm/icons/message-square.mjs",
  () => "MessageSquare",
);
jest.mock("lucide-react-native/dist/esm/icons/user.mjs", () => "User");

jest.mock("@/services/auth/registration", () => {
  const actual = jest.requireActual("@/services/auth/registration");
  return {
    ...actual,
    registerApplicant: jest.fn(),
  };
});

import RegisterScreen from "@/app/(auth)/register";
import { registerApplicant } from "@/services/auth/registration";

const mockedRegisterApplicant = registerApplicant as jest.Mock;

describe("RegisterScreen Component & Navigation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMemStorage.clear();
  });

  it("renders all registration form fields and controls", () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<RegisterScreen />);
    });

    const root = renderer!.root;
    expect(
      root.findByProps({ testID: "register-username-input" }),
    ).toBeTruthy();
    expect(root.findByProps({ testID: "register-email-input" })).toBeTruthy();
    expect(
      root.findByProps({ testID: "register-password-input" }),
    ).toBeTruthy();
    expect(
      root.findByProps({ testID: "register-confirm-password-input" }),
    ).toBeTruthy();
    expect(root.findByProps({ testID: "register-message-input" })).toBeTruthy();
    expect(root.findByProps({ testID: "register-submit-button" })).toBeTruthy();
    expect(root.findByProps({ testID: "register-back-button" })).toBeTruthy();
  });

  it("navigates back to login when back button is pressed", () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<RegisterScreen />);
    });

    const backBtn = renderer!.root.findByProps({
      testID: "register-back-button",
    });
    act(() => {
      backBtn.props.onPress();
    });

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it("navigates to login when sign in link is pressed", () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<RegisterScreen />);
    });

    const signinLink = renderer!.root.findByProps({
      testID: "register-signin-link",
    });
    act(() => {
      signinLink.props.onPress();
    });

    expect(mockReplace).toHaveBeenCalledWith("/(auth)/login");
  });

  it("validates form fields and displays error banner when submitted empty", async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<RegisterScreen />);
    });

    const submitBtn = renderer!.root.findByProps({
      testID: "register-submit-button",
    });
    await act(async () => {
      submitBtn.props.onPress();
    });

    const errorBanner = renderer!.root.findByProps({
      testID: "register-error-banner",
    });
    expect(errorBanner).toBeTruthy();
    expect(mockedRegisterApplicant).not.toHaveBeenCalled();
  });

  it("displays password byte warning and prevents submission when password exceeds 72 UTF-8 bytes", async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<RegisterScreen />);
    });

    const pwdInput = renderer!.root.findByProps({
      testID: "register-password-input",
    });
    const over72Unicode = "音樂密碼測試".repeat(4) + "密"; // 75 bytes

    act(() => {
      pwdInput.props.onChangeText(over72Unicode);
    });

    const submitBtn = renderer!.root.findByProps({
      testID: "register-submit-button",
    });
    expect(submitBtn.props.disabled).toBe(true);

    await act(async () => {
      submitBtn.props.onPress();
    });

    expect(mockedRegisterApplicant).not.toHaveBeenCalled();
  });

  it("successfully submits request and renders success confirmation view without persisting password", async () => {
    mockedRegisterApplicant.mockResolvedValueOnce({
      success: true,
      id: "registered-uuid-1",
      message: "Request received",
    });

    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<RegisterScreen />);
    });

    const root = renderer!.root;

    // Fill form
    act(() => {
      root
        .findByProps({ testID: "register-username-input" })
        .props.onChangeText("alex_tnk");
      root
        .findByProps({ testID: "register-email-input" })
        .props.onChangeText("alex@tnk21.com");
      root
        .findByProps({ testID: "register-password-input" })
        .props.onChangeText("SuperSecret123!");
      root
        .findByProps({ testID: "register-confirm-password-input" })
        .props.onChangeText("SuperSecret123!");
      root
        .findByProps({ testID: "register-message-input" })
        .props.onChangeText("Excited to try TnK Music!");
    });

    // Submit
    const submitBtn = root.findByProps({ testID: "register-submit-button" });
    await act(async () => {
      await submitBtn.props.onPress();
    });

    expect(mockedRegisterApplicant).toHaveBeenCalledWith({
      preferred_username: "alex_tnk",
      email: "alex@tnk21.com",
      password: "SuperSecret123!",
      confirm_password: "SuperSecret123!",
      message: "Excited to try TnK Music!",
    });

    // Confirm that storage was NOT touched and no password was persisted
    expect(mockMemStorage.size).toBe(0);
    for (const [key, val] of mockMemStorage.entries()) {
      expect(key).not.toContain("password");
      expect(val).not.toContain("SuperSecret123!");
    }

    // Success screen rendered
    const returnBtn = root.findByProps({
      testID: "register-return-signin-button",
    });
    expect(returnBtn).toBeTruthy();

    // Tapping return button navigates to login
    act(() => {
      returnBtn.props.onPress();
    });
    expect(mockReplace).toHaveBeenCalledWith("/(auth)/login");
  });
});
