import * as FileSystem from 'expo-file-system';

export const getCachedImage = async (imageUrl, imageName) => {
  try {
    const dir = FileSystem.documentDirectory + 'product_images/';
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });

    const localPath = dir + imageName;
    const fileInfo = await FileSystem.getInfoAsync(localPath);

    // Si ya existe localmente, la devolvemos
    if (fileInfo.exists) {
      return localPath;
    }

    // Si no existe, la descargamos y guardamos
    const downloadResumable = await FileSystem.downloadAsync(imageUrl, localPath);
    return downloadResumable.uri;

  } catch (error) {
    console.error('Error caching image:', error);
    return null;
  }
};
