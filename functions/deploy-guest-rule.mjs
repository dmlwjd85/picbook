// One targeted migration for the default Firestore database. No document access.
import { readFile } from 'node:fs/promises'
import { GoogleAuth } from 'google-auth-library'
import { withSourceRule } from '../scripts/guest-rule.mjs'
if (process.env.GITHUB_REF !== 'refs/heads/main') throw Error('Only main may publish')
const project = 'projects/picbook-app-f0ce0'
const live = project + '/releases/cloud.firestore'
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] })
async function rules(method, name, data) {
  if (!name.startsWith(project+'/')) throw Error('Unexpected project')
  try {
    const response = await auth.request({ method, url: 'https://firebaserules.googleapis.com/v1/' + name, data })
    return response.data
  } catch (e) {
    // Never log credentials, headers, full responses or rule source.
    throw Error('Firebase Rules ' + method + ' ' + name.split('/')[2] + ' failed (' +
      (e.response?.status ?? 'connection') + ', ' + (e.response?.data?.error?.status ?? e.code ?? 'unknown') + ')')
  }
}
const before = await rules('GET',live)
const current = await rules('GET',before.rulesetName)
if (current.source.files.length !== 1) throw Error('Expected one source file')
const file = current.source.files[0]
const local = await readFile(new URL('../firestore.rules',import.meta.url),'utf8')
const content = withSourceRule(file.content,local)
if (content === file.content) console.log('Source rule already active')
else {
  const source = {files:[{name:file.name,content}]}
  const created = await rules('POST',project+'/rulesets',{source})
  if ((await rules('GET',live)).rulesetName !== before.rulesetName) throw Error('Concurrent production change')
  await rules('PATCH',live,{release:{name:live,rulesetName:created.name}})
  if ((await rules('GET',live)).rulesetName !== created.name) throw Error('Release not confirmed')
  console.log('Verified guestSourcesV1 release. Previous ruleset:', before.rulesetName)
}
