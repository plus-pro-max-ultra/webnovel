import {parseFile} from './import.mjs';
self.onmessage = async ({data}) => {
  try { self.postMessage({book:await parseFile(data)}); }
  catch (e) { self.postMessage({error:e.message||'無法解析檔案。'}); }
};
