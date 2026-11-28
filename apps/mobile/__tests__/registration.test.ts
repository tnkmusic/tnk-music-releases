import axios from "axios";
import {
  DEFAULT_REGISTRATION_API_URL,
  getUtf8ByteLength,
  RegistrationApiError,
  registerApplicant,
  validateRegistrationInput,
} from "@/services/auth/registration";

const mockPost = jest.fn();
jest.mock("axios", () => {
  const isAxiosError = (e: unknown) =>
    !!(e as { isAxiosError?: boolean })?.isAxiosError;
  return {
    __esModule: true,
    default: {
      post: (...args: unknown[]) => mockPost(...args),
      isAxiosError,
    },
    post: (...args: unknown[]) => mockPost(...args),
    isAxiosError,
  };
});

describe("Registration Service & Validation", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("getUtf8ByteLength", () => {
    it("computes exact byte length for ASCII characters", () => {
      expect(getUtf8ByteLength("hello")).toBe(5);
      expect(getUtf8ByteLength("a".repeat(72))).toBe(72);
      expect(getUtf8ByteLength("a".repeat(73))).toBe(73);
    });

    it("computes exact byte length for multi-byte Unicode (CJK 3 bytes per char)", () => {
      // '音樂' = 2 chars, 6 bytes
      expect(getUtf8ByteLength("音樂")).toBe(6);
      // 24 CJK chars = 72 bytes
      expect(getUtf8ByteLength("音樂密碼測試".repeat(4))).toBe(72);
      // 25 CJK chars = 75 bytes
      expect(getUtf8ByteLength("音樂密碼測試".repeat(4) + "密")).toBe(75);
    });

    it("computes exact byte length for 4-byte Unicode characters (emojis)", () => {
      // 🔑 is 4 bytes
      expect(getUtf8ByteLength("🔑")).toBe(4);
      expect(getUtf8ByteLength("Password🔑123")).toBe(15);
    });
  });

  describe("validateRegistrationInput", () => {
    const validBase = {
      preferred_username: "valid_user-123",
      email: "user@example.com",
      password: "ValidPassword123!",
      confirm_password: "ValidPassword123!",
      message: "Hello admin",
    };

    it("passes for valid input", () => {
      const res = validateRegistrationInput(validBase);
      expect(res.isValid).toBe(true);
      expect(Object.keys(res.errors).length).toBe(0);
    });

    it("rejects username shorter than 3 characters or longer than 30", () => {
      expect(
        validateRegistrationInput({ ...validBase, preferred_username: "ab" })
          .isValid,
      ).toBe(false);
      expect(
        validateRegistrationInput({
          ...validBase,
          preferred_username: "a".repeat(31),
        }).isValid,
      ).toBe(false);
    });

    it("rejects username with invalid characters", () => {
      expect(
        validateRegistrationInput({
          ...validBase,
          preferred_username: "user name",
        }).isValid,
      ).toBe(false);
      expect(
        validateRegistrationInput({
          ...validBase,
          preferred_username: "user@name",
        }).isValid,
      ).toBe(false);
      expect(
        validateRegistrationInput({
          ...validBase,
          preferred_username: "user#1",
        }).isValid,
      ).toBe(false);
    });

    it("rejects invalid email formats", () => {
      expect(
        validateRegistrationInput({ ...validBase, email: "invalid-email" })
          .isValid,
      ).toBe(false);
      expect(
        validateRegistrationInput({ ...validBase, email: "@domain.com" })
          .isValid,
      ).toBe(false);
      expect(
        validateRegistrationInput({ ...validBase, email: "user@" }).isValid,
      ).toBe(false);
    });

    it("rejects password shorter than 8 characters", () => {
      const res = validateRegistrationInput({
        ...validBase,
        password: "short",
        confirm_password: "short",
      });
      expect(res.isValid).toBe(false);
      expect(res.errors.password).toContain("at least 8 characters");
    });

    it("accepts password of exactly 72 UTF-8 bytes", () => {
      const exact72Ascii = "A".repeat(72);
      const res1 = validateRegistrationInput({
        ...validBase,
        password: exact72Ascii,
        confirm_password: exact72Ascii,
      });
      expect(res1.isValid).toBe(true);

      const exact72Unicode = "音樂密碼測試".repeat(4); // 24 chars = 72 bytes
      const res2 = validateRegistrationInput({
        ...validBase,
        password: exact72Unicode,
        confirm_password: exact72Unicode,
      });
      expect(res2.isValid).toBe(true);
    });

    it("rejects password exceeding 72 UTF-8 bytes even if character length <= 72", () => {
      // 25 chars, but 75 bytes
      const unicode75Bytes = "音樂密碼測試".repeat(4) + "密";
      const res = validateRegistrationInput({
        ...validBase,
        password: unicode75Bytes,
        confirm_password: unicode75Bytes,
      });
      expect(res.isValid).toBe(false);
      expect(res.errors.password).toContain(
        "exceeds maximum size of 72 UTF-8 bytes",
      );
    });

    it("rejects password confirmation mismatch", () => {
      const res = validateRegistrationInput({
        ...validBase,
        password: "ValidPassword123!",
        confirm_password: "DifferentPassword123!",
      });
      expect(res.isValid).toBe(false);
      expect(res.errors.confirm_password).toContain("Passwords do not match");
    });

    it("rejects message longer than 500 characters", () => {
      const res = validateRegistrationInput({
        ...validBase,
        message: "m".repeat(501),
      });
      expect(res.isValid).toBe(false);
      expect(res.errors.message).toContain("must not exceed 500 characters");
    });
  });

  describe("registerApplicant API Dispatch", () => {
    const validData = {
      preferred_username: "applicant",
      email: "applicant@tnk21.com",
      password: "SecretPassword123!",
      confirm_password: "SecretPassword123!",
      message: "Please grant access",
    };

    it("successfully submits registration and returns 201 response", async () => {
      mockPost.mockResolvedValueOnce({
        status: 201,
        data: {
          success: true,
          id: "req-1234-uuid",
          status_token: "token-321",
          message: "Registration request submitted successfully.",
        },
      });

      const res = await registerApplicant(validData);
      expect(res.success).toBe(true);
      expect(res.id).toBe("req-1234-uuid");
      expect(mockPost).toHaveBeenCalledWith(
        DEFAULT_REGISTRATION_API_URL,
        {
          preferred_username: "applicant",
          email: "applicant@tnk21.com",
          password: "SecretPassword123!",
          confirm_password: "SecretPassword123!",
          message: "Please grant access",
        },
        expect.objectContaining({
          headers: expect.objectContaining({
            "Content-Type": "application/json",
          }),
          timeout: 15000,
        }),
      );
    });

    it("handles 409 duplicate registration error", async () => {
      mockPost.mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 409,
          data: {
            error:
              "A registration request for this username or email is already pending review.",
          },
        },
      });

      await expect(registerApplicant(validData)).rejects.toThrow(
        RegistrationApiError,
      );

      mockPost.mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 409,
          data: {
            error:
              "A registration request for this username or email is already pending review.",
          },
        },
      });

      try {
        await registerApplicant(validData);
      } catch (err: any) {
        expect(err.status).toBe(409);
        expect(err.message).toContain("already pending review");
      }
    });

    it("handles 429 rate limiting with retry-after", async () => {
      mockPost.mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 429,
          headers: { "retry-after": "1800" },
          data: {
            error:
              "Too many registration requests from this network. Please try again later.",
          },
        },
      });

      try {
        await registerApplicant(validData);
        expect(true).toBe(false); // should not reach
      } catch (err: any) {
        expect(err).toBeInstanceOf(RegistrationApiError);
        expect(err.status).toBe(429);
        expect(err.retryAfter).toBe(1800);
      }
    });

    it("handles 500 server errors gracefully", async () => {
      mockPost.mockRejectedValueOnce({
        isAxiosError: true,
        response: {
          status: 500,
          data: { error: "Internal server error" },
        },
      });

      try {
        await registerApplicant(validData);
        expect(true).toBe(false);
      } catch (err: any) {
        expect(err).toBeInstanceOf(RegistrationApiError);
        expect(err.status).toBe(500);
        expect(err.message).toContain("server encountered an error");
      }
    });

    it("handles network failure and timeouts", async () => {
      mockPost.mockRejectedValueOnce({
        isAxiosError: true,
        code: "ECONNABORTED",
        message: "timeout of 15000ms exceeded",
      });

      await expect(registerApplicant(validData)).rejects.toThrow(
        /timed out|check your internet connection/i,
      );
    });
  });
});
