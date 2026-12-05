export function cropGeometry(width: number, height: number, zoom: number, x: number, y: number) {
  const side = Math.min(width, height) / zoom;
  return {
    side,
    sx: ((width - side) / 2) * (1 - x / 100),
    sy: ((height - side) / 2) * (1 - y / 100),
  };
}

export async function croppedPhoto(
  image: HTMLImageElement,
  zoom: number,
  x: number,
  y: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Fotoğraf hazırlanamadı.');
  const { side, sx, sy } = cropGeometry(image.naturalWidth, image.naturalHeight, zoom, x, y);
  context.drawImage(image, sx, sy, side, side, 0, 0, 512, 512);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Fotoğraf hazırlanamadı.'))),
      'image/png',
    ),
  );
}
