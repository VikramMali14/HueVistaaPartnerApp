import { choosePhoto, photoForm, takePhoto } from "../photo";

const mockCamera = jest.fn();
const mockLibrary = jest.fn();
jest.mock("expo-image-picker", () => ({
  CameraType: { front: "front" },
  requestCameraPermissionsAsync: async () => ({ granted: true }),
  launchCameraAsync: () => mockCamera(),
  launchImageLibraryAsync: () => mockLibrary(),
}));
jest.mock("@/lib/phone-copies", () => ({ photoStarts: jest.fn(), photoUnderWay: jest.fn() }));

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

/**
 * A phone may keep the app and make its page anew behind the camera. The camera's answer then goes to a
 * page that is gone, and Expo's picker, which takes itself to be open, turns the next ask away.
 */
describe("a camera that never answered", () => {
  const nothing = { canceled: true, assets: null };

  it("opens at the next press all the same", async () => {
    mockCamera.mockReturnValueOnce(new Promise(() => {}));
    void takePhoto();
    await new Promise((resolve) => setImmediate(resolve));
    expect(mockCamera).toHaveBeenCalledTimes(1);

    mockLibrary.mockResolvedValueOnce(nothing);
    mockLibrary.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///cache/ImagePicker/one.jpg", width: 900, height: 1200 }] });
    await expect(choosePhoto()).resolves.toEqual({ uri: "file:///cache/ImagePicker/one.jpg", size: { width: 900, height: 1200 } });
    expect(mockLibrary).toHaveBeenCalledTimes(2);

    // After that, going back from it is going back: it isn't opened a second time.
    mockCamera.mockResolvedValue(nothing);
    await expect(takePhoto()).resolves.toBeNull();
    expect(mockCamera).toHaveBeenCalledTimes(2);
  });
});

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
