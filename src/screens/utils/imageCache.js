import * as FileSystem from 'expo-file-system';

const CACHE_DIR = `${FileSystem.documentDirectory}product_images/`;

const buildSafeFileName = (imageKey) =>
  String(imageKey).replace(/[^a-zA-Z0-9._-]/g, '_');

export const getCachedImage = async (imageUrl, imageKey) => {
  if (!imageUrl || !imageKey) {
    return null;
  }

  try {
    await FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true });

    const localPath = CACHE_DIR + buildSafeFileName(imageKey);
    const fileInfo = await FileSystem.getInfoAsync(localPath);

    if (fileInfo.exists) {
      return localPath;
    }

    const downloadResumable = await FileSystem.downloadAsync(
      imageUrl,
      localPath
    );
    return downloadResumable.uri;
  } catch (error) {
    console.log('Error caching image:', error);
    return null;
  }
};
