// TODO: switch to @/lib/slip-image (dev-lead)
// Stand-in with the same signature. Dev's version scales the image to a 2000 px edge and saves a
// JPEG at quality 0.85, and throws when the browser cannot read the file as an image.
export async function prepareSlipImage(file: File): Promise<File> {
  return file;
}
