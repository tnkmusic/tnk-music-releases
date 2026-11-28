import type React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { getTimeGreeting } from "@/components/home/sections/RecentPlaysSection";

var mockUsername: string | null = "TnK";

jest.mock("@/stores/auth", () => ({
  useAuthBase: (selector: (state: { username: string | null }) => unknown) =>
    selector({
      username: mockUsername,
    }),
}));

jest.mock("@/stores/recentPlays", () => ({
  __esModule: true,
  default: (selector: (state: { recentPlays: never[] }) => unknown) =>
    selector({ recentPlays: [] }),
}));

jest.mock("@/stores/musicFolders", () => ({
  useCurrentMusicFolderId: () => undefined,
}));

jest.mock("@/hooks/backend/usePlaylists", () => ({
  usePlaylists: () => ({ data: undefined }),
}));

jest.mock("@/hooks/backend/useLists", () => ({
  useAlbumList2: () => ({ data: undefined }),
  useStarred2: () => ({ data: undefined }),
}));

jest.mock("@/components/home/HomeShortcut", () => {
  const { View } = require("react-native");
  return function MockHomeShortcut(props: Record<string, unknown>) {
    return <View {...props} />;
  };
});

jest.mock("@/components/ui/box", () => {
  const { View } = require("react-native");
  return {
    Box: (props: Record<string, unknown>) => <View {...props} />,
  };
});

jest.mock("@/components/ui/hstack", () => {
  const { View } = require("react-native");
  return {
    HStack: (props: Record<string, unknown>) => <View {...props} />,
  };
});

jest.mock("@/components/ui/vstack", () => {
  const { View } = require("react-native");
  return {
    VStack: (props: Record<string, unknown>) => <View {...props} />,
  };
});

jest.mock("@/components/ui/text", () => {
  const { Text } = require("react-native");
  return {
    Text: (props: Record<string, unknown>) => <Text {...props} />,
  };
});

import RecentPlaysSection from "@/components/home/sections/RecentPlaysSection";

interface MockTextNode {
  type: string;
  props: { children?: React.ReactNode; style?: Record<string, unknown> };
}

describe("Home Personalized Greeting", () => {
  describe("getTimeGreeting local time boundaries", () => {
    it("returns 'Good morning' between 05:00 and 11:59", () => {
      const d1 = new Date(2026, 10, 11, 5, 0, 0);
      const d2 = new Date(2026, 10, 11, 8, 30, 0);
      const d3 = new Date(2026, 10, 11, 11, 59, 59);

      expect(getTimeGreeting(d1)).toBe("Good morning");
      expect(getTimeGreeting(d2)).toBe("Good morning");
      expect(getTimeGreeting(d3)).toBe("Good morning");
    });

    it("returns 'Good afternoon' between 12:00 and 16:59", () => {
      const d1 = new Date(2026, 10, 11, 12, 0, 0);
      const d2 = new Date(2026, 10, 11, 14, 15, 0);
      const d3 = new Date(2026, 10, 11, 16, 59, 59);

      expect(getTimeGreeting(d1)).toBe("Good afternoon");
      expect(getTimeGreeting(d2)).toBe("Good afternoon");
      expect(getTimeGreeting(d3)).toBe("Good afternoon");
    });

    it("returns 'Good evening' between 17:00 and 20:59", () => {
      const d1 = new Date(2026, 10, 11, 17, 0, 0);
      const d2 = new Date(2026, 10, 11, 19, 0, 0);
      const d3 = new Date(2026, 10, 11, 20, 59, 59);

      expect(getTimeGreeting(d1)).toBe("Good evening");
      expect(getTimeGreeting(d2)).toBe("Good evening");
      expect(getTimeGreeting(d3)).toBe("Good evening");
    });

    it("returns 'Good night' between 21:00 and 04:59", () => {
      const d1 = new Date(2026, 10, 11, 21, 0, 0);
      const d2 = new Date(2026, 10, 11, 23, 45, 0);
      const d3 = new Date(2026, 10, 11, 0, 30, 0);
      const d4 = new Date(2026, 10, 11, 4, 59, 59);

      expect(getTimeGreeting(d1)).toBe("Good night");
      expect(getTimeGreeting(d2)).toBe("Good night");
      expect(getTimeGreeting(d3)).toBe("Good night");
      expect(getTimeGreeting(d4)).toBe("Good night");
    });
  });

  describe("RecentPlaysSection Personalized Greeting UI", () => {
    it("renders avatar initial 'T' and username 'TnK' on line 2 without the word 'User'", () => {
      mockUsername = "TnK";

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<RecentPlaysSection />);
      });

      const avatarInitial = renderer.root.findByProps({
        testID: "home-greeting-avatar-initial",
      });
      expect(avatarInitial.props.children).toBe("T");

      const line1 = renderer.root.findByProps({
        testID: "home-greeting-line-1",
      });
      expect(line1.props.children).toMatch(
        /Good (morning|afternoon|evening|night),/,
      );
      expect(line1.props.style.color).toBe("#FFFFFF");

      const line2 = renderer.root.findByProps({
        testID: "home-greeting-line-2",
      });
      // EXACT username only
      expect(line2.props.children).toBe("TnK");
      expect(line2.props.style.color).toBe("#A78BFA");

      // Verify "User" or "Username" never appears
      const textNodes = renderer.root.findAll(
        (node) => String(node.type) === "Text",
      ) as unknown as MockTextNode[];
      const fullText = textNodes.map((n) => n.props.children).join(" ");
      expect(fullText).not.toContain("TnK User");
      expect(fullText).not.toContain("User");
      expect(fullText).not.toContain("Username");
      expect(fullText).not.toContain("Welcome");

      act(() => {
        renderer.unmount();
      });
    });

    it("dynamically updates avatar initial and username when switching account", () => {
      mockUsername = "alex";

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<RecentPlaysSection />);
      });

      const avatarInitial = renderer.root.findByProps({
        testID: "home-greeting-avatar-initial",
      });
      expect(avatarInitial.props.children).toBe("A");

      const line2 = renderer.root.findByProps({
        testID: "home-greeting-line-2",
      });
      expect(line2.props.children).toBe("alex");

      act(() => {
        renderer.unmount();
      });
    });

    it("handles null or empty username gracefully without showing 'User'", () => {
      mockUsername = null;

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<RecentPlaysSection />);
      });

      const avatarInitial = renderer.root.findByProps({
        testID: "home-greeting-avatar-initial",
      });
      expect(avatarInitial.props.children).toBe("T");

      const line1 = renderer.root.findByProps({
        testID: "home-greeting-line-1",
      });
      expect(line1.props.children).toMatch(
        /Good (morning|afternoon|evening|night)/,
      );
      // No trailing comma when username is absent
      expect(line1.props.children).not.toContain(",");

      const line2Nodes = renderer.root.findAllByProps({
        testID: "home-greeting-line-2",
      });
      expect(line2Nodes.length).toBe(0);

      const textNodes = renderer.root.findAll(
        (node) => String(node.type) === "Text",
      ) as unknown as MockTextNode[];
      const fullText = textNodes.map((n) => n.props.children).join(" ");
      expect(fullText).not.toContain("User");

      act(() => {
        renderer.unmount();
      });
    });
  });
});
