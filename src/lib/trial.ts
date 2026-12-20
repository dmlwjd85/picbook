import { usesSameOriginWordverse } from './hosts'

// GitHub Pages와 bichum.net·Firebase Hosting 모두 같은 출처의 /wordverse/ 로 연결한다.
export const wordverseHome = usesSameOriginWordverse()
  ? '/wordverse/'
  : 'https://bichum.net/wordverse/'
export const wordverseTrial = wordverseHome + '?trial=1'
export const picbookTrial = '/trial/'
