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

/** From the phone's own picker, which hands over the one photo chosen: no permission is asked for. Null when nothing was. */
export async function choosePhoto(): Promise<PickedPhoto | null> {
  photoStarts();
  return picked(await ImagePicker.launchImageLibraryAsync(OPTIONS));
}

/** With the front camera, since it is a photo of the painter's own face. "off" when the camera may not be used. */
export async function takePhoto(): Promise<PickedPhoto | "off" | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return "off";
  photoStarts();
  return picked(await ImagePicker.launchCameraAsync({ ...OPTIONS, cameraType: ImagePicker.CameraType.front }));
}

/**
 * The photo that was on its way when the phone closed the app, or null when none was. Android hands it
 * over itself when it closed no more than the page; when it closed the whole app, the photo is only
 * where the camera put it. "lost" when none came.
 */
export async function photoLeftBehind(): Promise<PickedPhoto | "lost" | null> {
  const left = photoUnderWay();
  const result = await ImagePicker.getPendingResultAsync();
  const handedOver = result && "canceled" in result ? picked(result) : null;
  if (handedOver) return handedOver;
  if (!left) return null;
  return left.uri ? { uri: left.uri } : "lost";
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
