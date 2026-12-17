// Both projects share an origin on Pages. Firebase hosting serves PicBook alone.
export const wordverseHome = /\.(web\.app|firebaseapp\.com)$/.test(globalThis.location?.hostname ?? '')
  ? 'https://dmlwjd85.github.io/wordverse/'
  : '/wordverse/'
export const wordverseTrial = wordverseHome + '?trial=1'
export const picbookTrial = '/trial/'
