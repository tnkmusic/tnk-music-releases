import axios from "axios";

export const DEFAULT_REGISTRATION_API_URL =
  "https://register.tnk21.com/api/register";

export const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,30}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;
export const MAX_MESSAGE_LENGTH = 500;

export interface RegistrationInput {
  preferred_username: string;
  email: string;
  password: string;
  confirm_password: string;
  message?: string;
}

export interface RegistrationSuccessResponse {
  success: boolean;
  id: string;
  status_token?: string;
  message: string;
}

export type RegistrationValidationErrors = Partial<
  Record<keyof RegistrationInput, string>
>;

export class RegistrationApiError extends Error {
  status?: number;
  retryAfter?: number;

  constructor(message: string, status?: number, retryAfter?: number) {
    super(message);
    this.name = "RegistrationApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

/**
 * Accurately calculates the UTF-8 byte length of a string.
 * This is crucial for music-server bcrypt compatibility (72-byte ceiling).
 */
export function getUtf8ByteLength(str: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str).length;
  }
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const codePoint = str.codePointAt(i);
    if (codePoint === undefined) continue;
    if (codePoint <= 0x7f) {
      bytes += 1;
    } else if (codePoint <= 0x7ff) {
      bytes += 2;
    } else if (codePoint <= 0xffff) {
      bytes += 3;
    } else {
      bytes += 4;
      i++; // Surrogate pair
    }
  }
  return bytes;
}

/**
 * Validates registration input against backend constraints.
 */
export function validateRegistrationInput(input: RegistrationInput): {
  isValid: boolean;
  errors: RegistrationValidationErrors;
} {
  const errors: RegistrationValidationErrors = {};

  const username = input.preferred_username?.trim() ?? "";
  if (!username) {
    errors.preferred_username = "Username is required";
  } else if (!USERNAME_REGEX.test(username)) {
    errors.preferred_username =
      "Username must be 3–30 characters and contain only letters, numbers, hyphens, underscores, or dots";
  }

  const email = input.email?.trim().toLowerCase() ?? "";
  if (!email) {
    errors.email = "Email address is required";
  } else if (!EMAIL_REGEX.test(email) || email.length > 255) {
    errors.email = "Please enter a valid email address";
  }

  const password = input.password ?? "";
  if (!password) {
    errors.password = "Password is required";
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  } else {
    const bytes = getUtf8ByteLength(password);
    if (bytes > MAX_PASSWORD_BYTES) {
      errors.password = `Password exceeds maximum size of ${MAX_PASSWORD_BYTES} UTF-8 bytes (${bytes} bytes)`;
    }
  }

  const confirmPassword = input.confirm_password ?? "";
  if (!confirmPassword) {
    errors.confirm_password = "Confirm password is required";
  } else if (confirmPassword !== password) {
    errors.confirm_password = "Passwords do not match";
  }

  const message = input.message?.trim();
  if (message && message.length > MAX_MESSAGE_LENGTH) {
    errors.message = `Message must not exceed ${MAX_MESSAGE_LENGTH} characters`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Submits applicant registration request to the TnK Music backend.
 *
 * Security requirements:
 * - Passwords are NEVER logged, saved to local storage, or sent to crash reporting.
 * - Credentials are sent only over HTTPS to the designated registration endpoint.
 */
export async function registerApplicant(
  input: RegistrationInput,
  customApiUrl?: string,
): Promise<RegistrationSuccessResponse> {
  const validation = validateRegistrationInput(input);
  if (!validation.isValid) {
    const firstErrorMessage =
      Object.values(validation.errors)[0] || "Invalid registration information";
    throw new RegistrationApiError(firstErrorMessage, 400);
  }

  const targetUrl =
    customApiUrl ||
    process.env.EXPO_PUBLIC_REGISTRATION_API_URL ||
    DEFAULT_REGISTRATION_API_URL;

  const payload = {
    preferred_username: input.preferred_username.trim(),
    email: input.email.trim().toLowerCase(),
    password: input.password,
    confirm_password: input.confirm_password,
    message: input.message?.trim() ? input.message.trim() : null,
  };

  try {
    const response = await axios.post<RegistrationSuccessResponse>(
      targetUrl,
      payload,
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        timeout: 15000,
      },
    );

    if (response.status === 201 && response.data) {
      return response.data;
    }

    throw new RegistrationApiError(
      response.data?.message ||
        "Registration request received an unexpected response.",
      response.status,
    );
  } catch (error: unknown) {
    if (error instanceof RegistrationApiError) {
      throw error;
    }

    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const responseData = error.response?.data as
        | { error?: string; message?: string }
        | undefined;
      const backendMessage = responseData?.error || responseData?.message;

      if (status === 400) {
        throw new RegistrationApiError(
          backendMessage ||
            "Invalid registration data. Please check all fields.",
          400,
        );
      }

      if (status === 409) {
        throw new RegistrationApiError(
          backendMessage ||
            "A registration request for this username or email is already pending review or active.",
          409,
        );
      }

      if (status === 429) {
        const retryHeader = error.response?.headers?.["retry-after"];
        const retrySeconds = retryHeader
          ? parseInt(retryHeader, 10)
          : undefined;
        throw new RegistrationApiError(
          backendMessage ||
            "Too many registration requests from this network. Please try again later.",
          429,
          retrySeconds,
        );
      }

      if (status && status >= 500) {
        throw new RegistrationApiError(
          "The server encountered an error processing your registration. Please try again shortly.",
          status,
        );
      }

      if (error.code === "ECONNABORTED" || error.message?.includes("timeout")) {
        throw new RegistrationApiError(
          "The request timed out. Please check your internet connection and try again.",
        );
      }

      if (!error.response) {
        throw new RegistrationApiError(
          "Unable to connect to the registration server. Please check your internet connection.",
        );
      }
    }

    throw new RegistrationApiError(
      "An unexpected error occurred while submitting your registration request.",
    );
  }
}
