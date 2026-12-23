const fs=require('node:fs'),assert=require('node:assert/strict')
// Every file must carry the release number that index.html asks for (see public/release.js).
const page=fs.readFileSync('public/index.html','utf8')
const parts=[...page.matchAll(/(?:src|href)="([\w.]+)\?v=([\d.]+)"/g)],release=parts[0][2]
assert(parts.every(([,,version])=>version===release),'index.html names more than one release')
const files=fs.readdirSync('public').filter(name=>/\.(js|css)$/.test(name)).sort()
assert.deepEqual(parts.map(([,name])=>name).sort(),files)
for(const name of files){
 const found=[...fs.readFileSync('public/'+name,'utf8').matchAll(/(?:loadedParts\?\?=\[\]\)\.push\('|--release:")([\d.]+)/g)].map(m=>m[1])
 assert.deepEqual(found,[release],name)
}
assert(page.indexOf('release.js')<page.indexOf('cloud.js')&&page.indexOf('release.js')>page.indexOf('app.js'))
console.log('One release number in every file passed')
// release.js needs the browser's own window.stop, so the paging code may not leak names.
assert(/\(\(\)=>\{[\s\S]*\}\)\(\)\n;\(globalThis/.test(fs.readFileSync('public/pager.js','utf8')))
// A running app notices a newer release, and stays calm when there is none or no answer.
const vm=require('node:vm'),script={src:'app.js?v='+release}
const asked=html=>{
 const env=vm.createContext({window:{stop(){}},document:{querySelectorAll:()=>[script],querySelector:()=>({}),documentElement:{},body:{classList:{add(){}}},addEventListener(){}},getComputedStyle:()=>({getPropertyValue:()=>release}),setTimeout(){},sessionStorage:{getItem:()=>9,setItem(){}},fetch:async()=>({ok:html!==null,text:async()=>html})})
 vm.runInContext(fs.readFileSync('public/release.js','utf8'),env)
 return env.window.newRelease()
}
;(async()=>{
 assert.equal(await asked(page),false)
 assert.equal(await asked(page.replaceAll('?v='+release,'?v=99.0.0')),true)
 assert.equal(await asked(null),false)
 assert.equal(await asked('<p>Offline</p>'),false)
 console.log('A running app notices a new release')
})().catch(error=>{console.error(error);process.exitCode=1})
