import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

/** The long edge a photo is shrunk to before it is sent, as the painter website does: quick on a slow connection. */
export const MAX_EDGE = 1600;
const QUALITY = 0.82;

/** A photo as the phone gave it. */
export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
}

const OPTIONS = { mediaTypes: ["images"], quality: 1, exif: false } satisfies ImagePicker.ImagePickerOptions;

function picked(result: ImagePicker.ImagePickerResult): PickedPhoto | null {
  const asset = result.canceled ? null : result.assets[0];
  return asset ? { uri: asset.uri, width: asset.width, height: asset.height } : null;
}

/** From the phone's own picker, which hands over the one photo chosen: no permission is asked for. Null when nothing was. */
export async function choosePhoto(): Promise<PickedPhoto | null> {
  return picked(await ImagePicker.launchImageLibraryAsync(OPTIONS));
}

/** With the front camera, since it is a photo of the painter's own face. "off" when the camera may not be used. */
export async function takePhoto(): Promise<PickedPhoto | "off" | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return "off";
  return picked(await ImagePicker.launchCameraAsync({ ...OPTIONS, cameraType: ImagePicker.CameraType.front }));
}

/**
 * A photo taken just before Android closed the app to make room for the camera — it does, on a
 * phone with little memory — handed over when the app is back. Null when there is none.
 */
export async function photoLeftBehind(): Promise<PickedPhoto | null> {
  const result = await ImagePicker.getPendingResultAsync();
  return result && "canceled" in result ? picked(result) : null;
}

/** Shrunk to {@link MAX_EDGE}, never made larger, and re-encoded as a JPEG, which also leaves out where it was taken. */
export async function photoForm(photo: PickedPhoto): Promise<FormData> {
  const work = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > MAX_EDGE) {
    work.resize(photo.width >= photo.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const saved = await (await work.renderAsync()).saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
  const form = new FormData();
  if (Platform.OS === "web") {
    form.append("photo", await (await fetch(saved.uri)).blob(), "me.jpg");
  } else {
    // React Native's own way to send a file from where it is on the phone.
    form.append("photo", { uri: saved.uri, name: "me.jpg", type: "image/jpeg" } as unknown as Blob);
  }
  return form;
}
