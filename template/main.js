window.WebComic = window.WebComic || {};

document.addEventListener('DOMContentLoaded', async () => {
  const { Viewer, PageUI, AuthorWorks, PrintGuide, Actions } = window.WebComic;

  if (Viewer) Viewer.init();
  if (PageUI) PageUI.init();
  if (Actions) Actions.init();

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

    const isLogin = Number(data.isLogin ?? 0) === 1;
    const showBook = Number(data.showBook ?? 1);
    const rawPages = Array.isArray(data.pages) ? data.pages : [];

    if (Actions) {
      Actions.setLoggedIn(isLogin);
      Actions.setLikeState(data.isLiked, data.likeCount);
      Actions.setPrintedState(
        data.isPrinted ?? data.print?.isPrinted ?? 0,
        data.printCount ?? data.print?.printCount ?? 0
      );
    }

    if (PageUI) {
      PageUI.setLoggedIn(isLogin);
      PageUI.renderWorkStatus(data.status, data.date);
      PageUI.renderComments(data.comment);
    }
    if (AuthorWorks) AuthorWorks.render(data.works);

    // ログイン時のブックマーク・フォロー状態をボタンに反映
    if (Actions && isLogin) {
      Actions.setBookmarkState(data.isBookmarked);
      Actions.setFollowState(data.isFollowed);
    }

    // 一般公開（showBook === 1）のときのみ最初から印刷機能を有効化
    if (PrintGuide && showBook === 1) {
      PrintGuide.setup(data.status, data.print);
    }

    if (Viewer) {
      Viewer.applyState(showBook, isLogin ? 1 : 0, bookId, rawPages, () => {
        // パスワード認証（showBook === 2）が通過した瞬間に初めて印刷機能を解放
        if (PrintGuide && showBook === 2) {
          PrintGuide.setup(data.status, data.print);
        }
      });
    }
  } catch (error) {
    console.error('JSONデータの読み込みに失敗しました:', error);
  }
});
