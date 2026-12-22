(() => {
  const localFile = location.protocol === 'file:';
  const base = localFile ? new URL('.', document.currentScript.src).href : `${location.origin}/`;
  const asset = path => localFile ? new URL(path,base).href : '/'+path;

  window.GLOBAL_REKLAM_ASSETS = {
    globalreklam: asset('assets/globalreklam.png'),
    tvshop: asset('assets/tvshop.webp'),
    tvshop_round: asset('assets/tvshop_round.webp'),
    dailybaku: asset('assets/dailybaku.webp'),
    dailyazerbaijan: asset('assets/dailyazerbaijan.jpg'),
    discoveryazerbaijan: asset('assets/discoveryazerbaijan.jpg')
  };
})();
