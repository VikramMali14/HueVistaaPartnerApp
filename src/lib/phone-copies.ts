import { Directory, File, Paths } from "expo-file-system";

/** Where the phone's pickers, and the shrinking of a photo, leave their copies in the app's own cache. */
const PICKED = "ImagePicker";
const FOLDERS = { photos: [PICKED, "ImageManipulator"], boards: ["DocumentPicker"] };

/** Kept beside a photo that is on its way, and gone when it is: when the camera, or the phone's photos, were opened. */
const NOTE = "under-way.txt";
/** By then the painter has gone on to something else. */
const TOO_LATE_MS = 60 * 60_000;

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

/**
 * Called as the camera, or the phone's photos, are opened. They are another app, and a phone with
 * little memory closes this one to make room for it: this is how it knows, once it is open again,
 * that a photo was on its way.
 */
export function photoStarts(): void {
  dropCopies("photos");
  try {
    const folder = new Directory(Paths.cache, PICKED);
    folder.create({ intermediates: true, idempotent: true });
    new File(folder, NOTE).write(String(Date.now()));
  } catch {
    // Then an app closed meanwhile opens on its first page, and the photo is taken again.
  }
}

/**
 * The photo that was on its way when the phone closed the app, or null when none was. Its `uri` is
 * where the camera put it, and null when nothing was taken or chosen.
 */
export function photoUnderWay(): { uri: string | null } | null {
  try {
    const folder = new Directory(Paths.cache, PICKED);
    const note = new File(folder, NOTE);
    if (!note.exists) return null;
    const waited = Date.now() - Number(note.textSync());
    if (!(waited >= 0 && waited < TOO_LATE_MS)) {
      dropCopies("photos");
      return null;
    }
    // The camera's file is there from the start, and empty until a photo is taken.
    const photo = folder.list().find((file) => file instanceof File && file.name !== NOTE && file.size > 0);
    return { uri: photo?.uri ?? null };
  } catch {
    return null;
  }
}
