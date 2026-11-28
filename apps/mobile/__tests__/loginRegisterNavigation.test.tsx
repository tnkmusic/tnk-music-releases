import React from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import TestRenderer, { act } from "react-test-renderer";

jest.mock("@tanstack/react-form", () => ({
  useForm: () => ({
    Field: ({ children }: any) =>
      children({
        state: { value: "" },
        handleChange: jest.fn(),
      }),
    Subscribe: ({ children }: any) => children(false),
    handleSubmit: jest.fn(),
    state: { isSubmitting: false, values: {} },
  }),
}));

jest.mock("react-native-mmkv", () => ({
  createMMKV: () => ({
    set: jest.fn(),
    getString: jest.fn(),
    getBoolean: jest.fn(),
    remove: jest.fn(),
    getAllKeys: jest.fn(() => []),
  }),
}));

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({}),
}));

jest.mock("uniwind", () => ({
  Uniwind: { getCSSVariable: () => ["#FFFFFF"] },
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
jest.mock("@/components/ui/toast", () => ({
  useToast: () => ({ show: jest.fn() }),
  Toast: "Toast",
  ToastTitle: "ToastTitle",
  ToastDescription: "ToastDescription",
}));
jest.mock("@/components/ui/checkbox", () => ({
  Checkbox: "Checkbox",
  CheckboxIndicator: "CheckboxIndicator",
  CheckboxIcon: "CheckboxIcon",
  CheckboxLabel: "CheckboxLabel",
}));
jest.mock("@/components/ui/input", () => ({
  Input: "Input",
  InputField: "InputField",
  InputSlot: "InputSlot",
}));
jest.mock("@/components/ui/form-control", () => ({
  FormControl: "FormControl",
}));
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
jest.mock("lucide-react-native/dist/esm/icons/user.mjs", () => "User");

jest.mock("@/components/ui/icon", () => ({
  CheckIcon: "CheckIcon",
  Icon: "Icon",
  createIcon: jest.fn(),
}));
jest.mock(
  "@/components/auth/ServerStatusIndicator",
  () => "ServerStatusIndicator",
);
jest.mock(
  "@/components/auth/CertificateTrustDialog",
  () => "CertificateTrustDialog",
);
jest.mock(
  "@/components/auth/LocalLibraryInfoDialog",
  () => "LocalLibraryInfoDialog",
);
jest.mock(
  "@/components/player/ServerConnectionDetailsSheet",
  () => "ServerConnectionDetailsSheet",
);
jest.mock(
  "@/components/forms/AdvancedSettingsSection",
  () => "AdvancedSettingsSection",
);
jest.mock(
  "@/components/forms/ClientCertificateField",
  () => "ClientCertificateField",
);
jest.mock("@/components/forms/CustomHeadersField", () => "CustomHeadersField");
jest.mock("@/components/forms/FallbackUrlField", () => "FallbackUrlField");
jest.mock("@/components/forms/LibraryPathField", () => "LibraryPathField");
jest.mock("@/components/forms/LocalPathsField", () => "LocalPathsField");
jest.mock(
  "@/components/forms/PlainPasswordAuthField",
  () => "PlainPasswordAuthField",
);
jest.mock("@/components/forms/UrlInputField", () => "UrlInputField");
jest.mock("@/components/forms/FieldError", () => ({
  __esModule: true,
  default: () => null,
  showFieldError: () => false,
  handleFieldBlur: () => {},
}));

jest.mock("@/services/auth/authenticate", () => ({
  authenticateWithFallback: jest.fn(),
  loginFailureMessage: jest.fn(),
  loginFailureStatus: jest.fn(),
  SslUntrustedError: class SslUntrustedError extends Error {},
}));
jest.mock("@/services/auth/sessionUsername", () => ({
  sessionUsernameFor: jest.fn(),
}));
jest.mock("@/services/errorReporting", () => ({
  reportError: jest.fn(),
  scrubUrl: jest.fn(),
}));
jest.mock("@/services/fileSource/smbAddress", () => ({
  parseSmbUrl: jest.fn(),
}));
jest.mock("@/services/local/paths", () => ({
  foldersRemoved: jest.fn(),
  samePaths: jest.fn(),
}));
jest.mock("@/services/sslTrust", () => ({
  syncSslClientCertificates: jest.fn(),
  syncSslProxy: jest.fn(),
}));
jest.mock("@/stores/localLibrary", () => ({
  flagLocalRescanOnEntry: jest.fn(),
}));

jest.mock("@/modules/smb", () => ({ isSmbAvailable: () => false }));
jest.mock("@/modules/ssl-trust", () => ({
  hostnameFromUrl: () => "",
  isSslTrustAvailable: () => false,
  trustCertificate: jest.fn(),
  getStorageEncryptionKey: () => null,
}));

jest.mock("@/stores/auth", () => ({
  __esModule: true,
  default: (selector: any) =>
    selector({ login: jest.fn(), isAuthenticated: false }),
  loginSchema: {},
}));

jest.mock("@/stores/servers", () => {
  const actual = jest.requireActual("@/stores/servers");
  return {
    ...actual,
    __esModule: true,
    default: (selector: any) =>
      selector({
        servers: [
          {
            id: "srv-1",
            url: "https://music.tnk21.com",
            type: "navidrome",
            current: true,
          },
        ],
        users: [],
        addServer: jest.fn(),
        setCurrentServer: jest.fn(),
        addOrUpdateUser: jest.fn(),
      }),
  };
});

jest.mock("@/stores/recentPlays", () => ({
  __esModule: true,
  default: () => ({ clearRecentPlays: jest.fn() }),
}));

import LoginScreen from "@/app/(auth)/login";

describe("LoginScreen Navigation to Register", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders 'Request Access' link and navigates to /(auth)/register when pressed", () => {
    let renderer: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<LoginScreen />);
    });

    const registerLink = renderer!.root.findByProps({
      testID: "login-register-link",
    });
    expect(registerLink).toBeTruthy();

    act(() => {
      registerLink.props.onPress();
    });

    expect(mockPush).toHaveBeenCalledWith("/(auth)/register");

    act(() => {
      renderer.unmount();
    });
  });
});
