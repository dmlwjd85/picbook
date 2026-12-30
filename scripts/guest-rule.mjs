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

// The visit collection is independent of guest progress. Never replace a live rule.
export function withSourceRule(live, local) {
  const blocks = local.match(/^    \/\/ BEGIN guestSourcesV1[\s\S]*?^    \/\/ END guestSourcesV1$/gm)
  if (blocks?.length !== 1) throw Error('Expected one source block')
  const block = blocks[0]
  const code = live.replace(/\/\/[^\n]*/g, '')
  const scopes = [...live.matchAll(/^[ \t]*match\s+\/databases\/\{database\}\/documents\s*\{/gm)]
  if (scopes.length !== 1 || !/service\s+cloud\.firestore\s*\{/.test(code)
    || !code.includes('match /admins/{uid}') || !code.includes('match /users/{uid}') || /=\s*\*\*/.test(code))
    throw Error('Unexpected production rules. No changes made.')
  if (live.includes(block) && live.split('match /guestSourcesV1/').length === 2) return live
  if (live.includes('guestSourcesV1')) throw Error('Conflicting visit rule. No changes made.')
  const at = scopes[0].index + scopes[0][0].length
  return live.slice(0,at) + '\n' + block + '\n' + live.slice(at)
}
