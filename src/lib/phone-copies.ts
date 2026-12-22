import { Directory, Paths } from "expo-file-system";

/** Where the phone's pickers, and the shrinking of a photo, leave their copies in the app's own cache. */
const FOLDERS = { photos: ["ImagePicker", "ImageManipulator"], boards: ["DocumentPicker"] };

/**
 * Drops those copies once they have been used. The photo as the camera took it says where that was,
 * and a board is a customer's house: neither has any business staying on the phone. Never throws —
 * the phone clears an app's cache itself when it needs the room.
 */
export function dropCopies(of: keyof typeof FOLDERS): void {
  for (const name of FOLDERS[of]) {
    try {
      const folder = new Directory(Paths.cache, name);
      if (folder.exists) folder.delete();
    } catch {
      // Left for the phone to clear.
    }
  }
}
