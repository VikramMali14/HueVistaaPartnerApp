import { photoForm } from "../photo";

const mockResize = jest.fn();
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: {
    manipulate: () => ({
      resize: mockResize,
      renderAsync: async () => ({ width: 2448, height: 3264, saveAsync: async () => ({ uri: "file:///cache/ImageManipulator/small.jpg" }) }),
    }),
  },
}));
// A file on the phone, as expo-file-system hands it over.
jest.mock("expo-file-system", () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get name() {
      return this.uri.split("/").pop();
    }
    get type() {
      return "image/jpeg";
    }
    async bytes() {
      return new Uint8Array([74, 80, 69, 71]);
    }
  },
}));

beforeEach(() => mockResize.mockClear());

/**
 * The request as a phone makes it. There the app's fetch is Expo's, which turns a form into bytes with
 * this same function and refuses a part it can't read; a faked one would let anything through.
 */
async function sentBy(form: FormData): Promise<string> {
  const { body } = await jest.requireActual("expo/src/winter/fetch/convertFormData").convertFormDataAsync(form, "edge");
  return String.fromCharCode(...(body as Uint8Array));
}

describe("photoForm", () => {
  it("is a form the phone's fetch can send, with the photo as a named JPEG", async () => {
    const sent = await sentBy(await photoForm({ uri: "file:///cache/me.heic", size: { width: 3000, height: 4000 } }));
    expect(sent).toContain('name="photo"; filename="small.jpg"');
    expect(sent).toContain("content-type: image/jpeg");
    expect(sent).toContain("\r\n\r\nJPEG\r\n--edge--");
  });

  it("shrinks the long edge, and never makes a photo larger", async () => {
    await photoForm({ uri: "file:///a.jpg", size: { width: 4000, height: 3000 } });
    expect(mockResize).toHaveBeenLastCalledWith({ width: 1600 });
    await photoForm({ uri: "file:///a.jpg", size: { width: 3000, height: 4000 } });
    expect(mockResize).toHaveBeenLastCalledWith({ height: 1600 });
    mockResize.mockClear();
    await photoForm({ uri: "file:///a.jpg", size: { width: 1200, height: 900 } });
    expect(mockResize).not.toHaveBeenCalled();
  });

  /** The camera's own file, found once the app was open again. */
  it("measures a photo that comes without its size", async () => {
    await photoForm({ uri: "file:///cache/ImagePicker/left.jpeg" });
    expect(mockResize).toHaveBeenLastCalledWith({ height: 1600 });
  });
});
