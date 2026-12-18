import api from './api';

export type SelectedFile = {name: string; uri: string; type: string};

export async function pickChatFile(): Promise<SelectedFile | undefined> {
  const picker = await import('@react-native-documents/picker');
  try {
    const [file] = await picker.pick({type: [picker.types.pdf, picker.types.images]});
    const name = file.name || '';
    const mime = /\.pdf$/i.test(name) ? 'application/pdf' : /\.jpe?g$/i.test(name) ? 'image/jpeg' : /\.png$/i.test(name) ? 'image/png' : '';
    if (!mime) throw Error('Choose a PDF, JPEG or PNG.');
    if (file.size != null && file.size > 8 * 1024 * 1024) throw Error('Choose a file of 8 MB or less.');
    return {name, uri: file.uri, type: mime};
  } catch (e) {
    if (picker.isErrorWithCode(e) && e.code === picker.errorCodes.OPERATION_CANCELED) return;
    throw e;
  }
}

export async function saveChatFile(peer: string, id: string, filename: string, mime: string) {
  const transfer = (await import('react-native-blob-util')).default;
  const picker = await import('@react-native-documents/picker');
  const folder = transfer.fs.dirs.CacheDir + '/match-chat-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  const safeName = filename.replace(/[^\p{L}\p{N}._() -]/gu, '_').replace(/^\.+/, '') || 'attachment';
  const path = folder + '/' + safeName;
  await transfer.fs.mkdir(folder);
  try {
    await api.downloadChatFile(peer, id, path);
    const [result] = await picker.saveDocuments({sourceUris: ['file://' + path.split('/').map(encodeURIComponent).join('/')],
      fileName: safeName, mimeType: mime, copy: true});
    if (result.error) throw Error(result.error);
  } catch (e) {
    if (!(picker.isErrorWithCode(e) && e.code === picker.errorCodes.OPERATION_CANCELED)) throw e;
  } finally {
    await transfer.fs.unlink(folder).catch(() => {});
  }
}
