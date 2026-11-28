import { FileMode, type File } from "expo-file-system";
import { sha256File } from "@/services/appUpdate/checksum";

jest.mock("expo-file-system", () => ({
  FileMode: {
    ReadOnly: "r",
  },
}));

describe("appUpdate/checksum", () => {
  function createMockFile(content: string) {
    const bytes = new TextEncoder().encode(content);
    let offset = 0;

    const handle = {
      readBytes: jest.fn((length: number) => {
        const chunk = bytes.slice(offset, offset + length);
        offset += chunk.length;
        return chunk;
      }),
      close: jest.fn(),
    };

    const file = {
      size: bytes.length,
      open: jest.fn(() => handle),
    } as unknown as File;

    return { file, handle };
  }

  it("calculates the correct SHA-256 checksum", () => {
    const { file } = createMockFile("TnK Music");

    expect(sha256File(file)).toBe(
      "7c36343f889cdbfdfb8defdaa5fe8396ae4e997c0efa4e3f7dc012e23125afdd",
    );
  });

  it("opens the file in read-only mode", () => {
    const { file } = createMockFile("TnK Music");

    sha256File(file);

    expect(file.open).toHaveBeenCalledWith(FileMode.ReadOnly);
  });

  it("closes the file handle after hashing", () => {
    const { file, handle } = createMockFile("TnK Music");

    sha256File(file);

    expect(handle.close).toHaveBeenCalledTimes(1);
  });

  it("closes the file handle when reading fails", () => {
    const { file, handle } = createMockFile("TnK Music");

    handle.readBytes.mockImplementation(() => {
      throw new Error("Read failed");
    });

    expect(() => sha256File(file)).toThrow("Read failed");
    expect(handle.close).toHaveBeenCalledTimes(1);
  });

  it("rejects empty files", () => {
    const file = {
      size: 0,
      open: jest.fn(),
    } as unknown as File;

    expect(() => sha256File(file)).toThrow();
    expect(file.open).not.toHaveBeenCalled();
  });
});
