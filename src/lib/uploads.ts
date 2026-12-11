export const IMAGE_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

export type ImageType = keyof typeof IMAGE_EXTENSIONS;

export const MAX_IMAGES = 5;
export const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
export const MAX_NOTES_LENGTH = 500;

export type Screenshot = { bytes: Uint8Array; type: ImageType };

export function isImageType(type: string): type is ImageType {
  return Object.hasOwn(IMAGE_EXTENSIONS, type);
}
