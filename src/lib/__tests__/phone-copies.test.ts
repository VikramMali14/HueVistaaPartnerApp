import { dropCopies } from "../phone-copies";

const mockFolders: Record<string, { exists: boolean; delete: jest.Mock }> = {};
jest.mock("expo-file-system", () => ({
  Paths: { cache: "cache" },
  Directory: function Directory(parent: string, name: string) {
    return mockFolders[`${parent}/${name}`];
  },
}));

beforeEach(() => {
  mockFolders["cache/ImagePicker"] = { exists: true, delete: jest.fn() };
  mockFolders["cache/ImageManipulator"] = { exists: true, delete: jest.fn() };
  mockFolders["cache/DocumentPicker"] = { exists: true, delete: jest.fn() };
});

describe("dropCopies", () => {
  it("drops a photo as it was picked and as it was sent, and leaves the boards", () => {
    dropCopies("photos");
    expect(mockFolders["cache/ImagePicker"]!.delete).toHaveBeenCalledTimes(1);
    expect(mockFolders["cache/ImageManipulator"]!.delete).toHaveBeenCalledTimes(1);
    expect(mockFolders["cache/DocumentPicker"]!.delete).not.toHaveBeenCalled();
  });

  it("drops a board's PDF, and leaves the photos", () => {
    dropCopies("boards");
    expect(mockFolders["cache/DocumentPicker"]!.delete).toHaveBeenCalledTimes(1);
    expect(mockFolders["cache/ImagePicker"]!.delete).not.toHaveBeenCalled();
  });

  it("does nothing without a folder, and goes on when one can't be dropped", () => {
    mockFolders["cache/ImagePicker"]!.delete.mockImplementation(() => {
      throw new Error("in use");
    });
    expect(() => dropCopies("photos")).not.toThrow();
    expect(mockFolders["cache/ImageManipulator"]!.delete).toHaveBeenCalledTimes(1);
    mockFolders["cache/DocumentPicker"]!.exists = false;
    dropCopies("boards");
    expect(mockFolders["cache/DocumentPicker"]!.delete).not.toHaveBeenCalled();
  });
});
