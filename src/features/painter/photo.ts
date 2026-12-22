import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { photoStarts, photoUnderWay } from "@/lib/phone-copies";

import { fileForForm } from "./read-file";

/** The long edge a photo is shrunk to before it is sent, as the painter website does: quick on a slow connection. */
export const MAX_EDGE = 1600;
const QUALITY = 0.82;

/** A photo as the phone gave it. One that was left behind comes without its size. */
export interface PickedPhoto {
  uri: string;
  size?: { width: number; height: number };
}

const OPTIONS = { mediaTypes: ["images"], quality: 1, exif: false } satisfies ImagePicker.ImagePickerOptions;

function picked(result: ImagePicker.ImagePickerResult): PickedPhoto | null {
  const asset = result.canceled ? null : result.assets[0];
  return asset ? { uri: asset.uri, size: { width: asset.width, height: asset.height } } : null;
}

/** The camera, or the phone's photos, were opened and haven't answered. */
let unanswered = false;

/**
 * Opens the camera, or the phone's photos. Now and then a phone keeps the app but makes its page anew
 * behind them, and that time is never answered. Expo's picker still takes itself to be open then: it
 * turns the next ask away at once, as if the painter had gone back, and opens when asked again.
 */
async function open(launch: () => Promise<ImagePicker.ImagePickerResult>): Promise<PickedPhoto | null> {
  photoStarts();
  const turnedAway = unanswered;
  unanswered = true;
  try {
    const result = await launch();
    return picked(turnedAway && result.canceled ? await launch() : result);
  } finally {
    unanswered = false;
  }
}

/** From the phone's own picker, which hands over the one photo chosen: no permission is asked for. Null when nothing was. */
export async function choosePhoto(): Promise<PickedPhoto | null> {
  return open(() => ImagePicker.launchImageLibraryAsync(OPTIONS));
}

/**
 * With the front camera, since it is a photo of the painter's own face. "off" when the camera can't be
 * used: up to Android 9 it also needs leave to save, which is asked for after the camera's own.
 */
export async function takePhoto(): Promise<PickedPhoto | "off" | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return "off";
  try {
    return await open(() => ImagePicker.launchCameraAsync({ ...OPTIONS, cameraType: ImagePicker.CameraType.front }));
  } catch {
    return "off";
  }
}

/**
 * The photo that was on its way when the phone closed the app, or null when none was. One from the
 * camera is where the camera put it. One from the phone's photos comes only when Android hands it over
 * by itself, which it seldom does, and "lost" says that it didn't.
 */
export async function photoLeftBehind(): Promise<PickedPhoto | "lost" | null> {
  const left = photoUnderWay();
  // Expo may hold an older one, or one whose file has gone: it is taken from there whatever comes of it.
  const result = await ImagePicker.getPendingResultAsync().catch(() => null);
  if (!left) return null;
  if (left.uri) return { uri: left.uri };
  return (result && "canceled" in result ? picked(result) : null) ?? "lost";
}

/** Shrunk to {@link MAX_EDGE}, never made larger, and re-encoded as a JPEG, which also leaves out where it was taken. */
export async function photoForm(photo: PickedPhoto): Promise<FormData> {
  const work = ImageManipulator.manipulate(photo.uri);
  const { width, height } = photo.size ?? (await work.renderAsync());
  if (Math.max(width, height) > MAX_EDGE) work.resize(width >= height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  const saved = await (await work.renderAsync()).saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
  const form = new FormData();
  form.append("photo", await fileForForm(saved.uri), "me.jpg");
  return form;
}
