import { dropCopies, photoStarts, photoUnderWay } from "../phone-copies";

/** The app's cache, as far as these need it: each file's path and what is in it. */
const mockDisk: Record<string, string> = {};
const mockStuck = new Set<string>();
type MockPart = string | { uri: string };
jest.mock("expo-file-system", () => {
  const join = (parts: MockPart[]) => parts.map((part) => (typeof part === "string" ? part : part.uri)).join("/");
  class File {
    uri: string;
    constructor(...parts: MockPart[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split("/").pop();
    }
    get exists() {
      return this.uri in mockDisk;
    }
    get size() {
      return mockDisk[this.uri]?.length ?? 0;
    }
    textSync() {
      return mockDisk[this.uri];
    }
    write(text: string) {
      mockDisk[this.uri] = text;
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: MockPart[]) {
      this.uri = join(parts);
    }
    private inside() {
      return Object.keys(mockDisk).filter((path) => path.startsWith(`${this.uri}/`));
    }
    get exists() {
      return this.inside().length > 0;
    }
    create() {}
    list() {
      return this.inside().map((path) => new File(path));
    }
    delete() {
      if (mockStuck.has(this.uri)) throw new Error("in use");
      for (const path of this.inside()) delete mockDisk[path];
    }
  }
  return { Paths: { cache: "file:///cache" }, File, Directory };
});

const left = () => Object.keys(mockDisk);

beforeEach(() => {
  for (const path of left()) delete mockDisk[path];
  mockStuck.clear();
});
afterEach(() => jest.restoreAllMocks());

describe("dropCopies", () => {
  beforeEach(() => {
    mockDisk["file:///cache/ImagePicker/me.jpeg"] = "as it was taken";
    mockDisk["file:///cache/ImageManipulator/small.jpg"] = "as it was sent";
    mockDisk["file:///cache/DocumentPicker/board.pdf"] = "a customer's house";
  });

  it("drops a photo as it was picked and as it was sent, and leaves the boards", () => {
    dropCopies("photos");
    expect(left()).toEqual(["file:///cache/DocumentPicker/board.pdf"]);
  });

  it("drops a board's PDF, and leaves the photos", () => {
    dropCopies("boards");
    expect(left()).toEqual(["file:///cache/ImagePicker/me.jpeg", "file:///cache/ImageManipulator/small.jpg"]);
  });

  it("does nothing without a folder, and goes on when one can't be dropped", () => {
    mockStuck.add("file:///cache/ImagePicker");
    expect(() => dropCopies("photos")).not.toThrow();
    expect(left()).toEqual(["file:///cache/ImagePicker/me.jpeg", "file:///cache/DocumentPicker/board.pdf"]);
    dropCopies("boards");
    expect(() => dropCopies("boards")).not.toThrow();
  });
});

/** What a photo leaves behind when the phone closes the app to make room for its camera. */
describe("photoUnderWay", () => {
  it("is nothing when no photo was asked for, or once it has been sent", () => {
    expect(photoUnderWay()).toBeNull();
    photoStarts();
    mockDisk["file:///cache/ImagePicker/new.jpeg"] = "JPEG";
    dropCopies("photos");
    expect(photoUnderWay()).toBeNull();
  });

  it("is the photo the camera took, and none of an earlier one", () => {
    mockDisk["file:///cache/ImagePicker/old.jpeg"] = "JPEG";
    photoStarts();
    // The camera's file is there, and empty, before anything is taken.
    mockDisk["file:///cache/ImagePicker/new.jpeg"] = "";
    expect(photoUnderWay()).toEqual({ uri: null });
    mockDisk["file:///cache/ImagePicker/new.jpeg"] = "JPEG";
    expect(photoUnderWay()).toEqual({ uri: "file:///cache/ImagePicker/new.jpeg" });
  });

  it("is forgotten, with its copies, once an hour has gone by", () => {
    photoStarts();
    mockDisk["file:///cache/ImagePicker/new.jpeg"] = "JPEG";
    const now = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(now + 61 * 60_000);
    expect(photoUnderWay()).toBeNull();
    expect(left()).toEqual([]);
  });
});
