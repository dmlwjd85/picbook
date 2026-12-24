// Keep the live classroom, membership, purchase and editorial rules byte for byte.
// Do not replace the full ruleset with a potentially older local copy.
const start = '// BEGIN guestStudyV1'
const end = '// END guestStudyV1'
const scope = /match\s+\/databases\/\{database\}\/documents\s*\{/
export function withGuestRule(live, local) {
  const left = local.indexOf(start)
  const right = local.indexOf(end)
  if (left < 0 || right <= left) throw Error('Guest rule markers missing')
  const rule = local.slice(left, right + end.length)
  if (live.includes(rule)) return live
  if (!scope.test(live) || live.includes('guestStudyV1') || /=\*\*/.test(live.replace(/\/\/[^\n]*/g, '')))
    throw Error('Unrecognized or conflicting live scope. Review rules in the console before continuing.')
  return live.replace(scope, (opening) => opening + '\n    ' + rule + '\n')
}
