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
