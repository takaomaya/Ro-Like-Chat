window.WebComic = window.WebComic || {};

window.WebComic.ViewerLoader = (() => {
  let blobPageUrls = [];
  let decodedImageCache = [];

  function revokeAll() {
    blobPageUrls.forEach((u) => URL.revokeObjectURL(u));
    blobPageUrls = [];
    decodedImageCache = [];
  }

  // 全画像をBlobとして一括ダウンロード＆デコードする
  async function preloadPages(rawUrls, onProgress) {
    const total = rawUrls.length;
    let loadedCount = 0;

    revokeAll();
    if (onProgress) onProgress(0, total);

    const promises = rawUrls.map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Image load failed: ${url}`);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);

      const img = new Image();
      img.src = objectUrl;
      if (img.decode) await img.decode();
      decodedImageCache.push(img);

      loadedCount += 1;
      if (onProgress) onProgress(loadedCount, total);
      return objectUrl;
    });

    blobPageUrls = await Promise.all(promises);
    return blobPageUrls;
  }

  // パスワード認証APIへ問い合わせてpages配列を取得する
  async function fetchAuthorizedPages(bookId, inputPassword) {
    const params = new URLSearchParams({
      book_id: bookId,
      password: inputPassword
    });
    const res = await fetch(`pages-auth.json?${params.toString()}`, { method: 'GET' });
    if (!res.ok) return null;

    const result = await res.json();
    if (result.status === 'ng' || !Array.isArray(result.pages) || result.pages.length === 0) {
      return null;
    }
    return result.pages;
  }

  window.addEventListener('pagehide', revokeAll);

  return { preloadPages, fetchAuthorizedPages, revokeAll };
})();
