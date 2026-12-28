// Read only edition and rule deployment capability, never read any documents.
import { execFileSync } from 'node:child_process'
const token = execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8'}).trim()
const project = 'projects/picbook-app-f0ce0'
async function get(endpoint,body) {
 const res = await fetch('https://'+endpoint, {headers:{Authorization:'Bearer '+token, 'Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
 console.log(endpoint.split('/')[0],res.status)
 if (res.ok) return res.json()
 return {}
}
const list=await get('firestore.googleapis.com/v1/'+project+'/databases')
for (const db of list.databases||[]) console.log(db.name,db.type,db.databaseEdition,db.locationId)
const current=await get('firebaserules.googleapis.com/v1/'+project+'/releases/cloud.firestore')
if (current.rulesetName?.startsWith(project+'/rulesets/')) {
 const r=await get('firebaserules.googleapis.com/v1/'+current.rulesetName)
 const code=r.source?.files?.[0]?.content||''
 console.log('scope',!!code, 'openAccount',code.includes('function openAccount('),'broad',/=\*\*/.test(code.replace(/\/\/[^\n]*/g,'')),'diary',code.includes('jamDiaryV1'))
}
const permissions=['firebaserules.rulesets.create','firebaserules.releases.update','firebaserules.releases.get','datastore.databases.get','datastore.databases.list']
console.log('permitted', (await get('cloudresourcemanager.googleapis.com/v1/'+project+':testIamPermissions',{permissions})).permissions)
