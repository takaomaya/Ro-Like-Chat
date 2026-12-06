window.WebComic = window.WebComic || {};

document.addEventListener('DOMContentLoaded', async () => {
  const { Viewer, PageUI, PrintGuide } = window.WebComic;

  if (Viewer) Viewer.init();
  if (PageUI) PageUI.init();

  try {
    const bookId = typeof BOOK_ID !== 'undefined' ? String(BOOK_ID) : '';
    const params = new URLSearchParams({ book_id: bookId });
    const requestUrl = `author-works.json?${params.toString()}`;

    const response = await fetch(requestUrl, {
      method: 'GET',
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();

    const isLogin = Number(data.isLogin ?? 0);
    const showBook = Number(data.showBook ?? 1);
    const rawPages = Array.isArray(data.pages) ? data.pages : [];

    if (PageUI) {
      if (isLogin === 1) PageUI.applyLoggedInUI();
      PageUI.renderWorkStatus(data.status, data.date);
      PageUI.renderComments(data.comment);
      PageUI.renderAuthorWorks(data.works);
    }

    if (PrintGuide) {
      PrintGuide.setup(data.status, data.print);
    }

    if (Viewer) {
      Viewer.applyState(showBook, isLogin, bookId, rawPages);
    }
  } catch (error) {
    console.error('JSONデータの読み込みに失敗しました:', error);
  }
});