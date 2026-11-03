const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function fitPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !TYPES.includes(file.type)) {
      reject(new Error('Choose a JPEG, PNG, or WebP image.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      reject(new Error('Choose an image smaller than 5 MB. It will be saved as a small picture.'));
      return;
    }
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      const scale = Math.max(size / image.width, size / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        if (!blob || blob.size > 100000) {
          reject(new Error('That picture is still too large. Choose a smaller image.'));
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const preview = String(reader.result);
          resolve({
            photoBase64: preview.split(',')[1],
            photoContentType: 'image/jpeg',
            preview,
          });
        };
        reader.onerror = () => reject(new Error('Could not read that image'));
        reader.readAsDataURL(blob);
      }, 'image/jpeg', 0.8);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image'));
    };
    image.src = url;
  });
}
