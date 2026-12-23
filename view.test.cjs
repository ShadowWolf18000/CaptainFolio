const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const files=['ledger','forecast','planner','progress','daily','purchase','summary','portfolio','subscriptions','backup','files','overview','icons','charts','transactions','features','app']
function open(store,deviceDark=false){
 const nodes={},classes=new Set()
 const node=q=>nodes[q]??={value:'',attributes:{},setAttribute(k,v){this.attributes[k]=v},elements:{},close(){}}
 let fields=[]
 const body={classList:{contains:c=>classes.has(c),toggle:c=>classes.has(c)?(classes.delete(c),false):(classes.add(c),true)}}
 const ids=['search','filter','category','bankFilter','since','until','minimum','maximum']
 const document={body,querySelector:node,addEventListener(type,fn){this[type]=fn},
  // A redraw replaces the fields, so each query returns fresh, empty ones.
  querySelectorAll:q=>q.includes('.tools')?fields=ids.map(id=>nodes['#'+id]={id,value:''}):[]}
 const env=vm.createContext({document,window:{scrollTo(){},matchMedia:()=>({matches:deviceDark,addEventListener(){}})},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]}})
 for(const name of files)vm.runInContext(fs.readFileSync('public/'+name+'.js','utf8'),env)
 return {node,classes,run:s=>vm.runInContext(s,env),field:id=>fields.find(f=>f.id===id)}
}
// Without a choice the theme follows the device. A choice wins over the device.
assert.deepEqual([...open({},true).classes],['dark'])
assert.deepEqual([...open({'cf.theme':''},true).classes],[])
assert.deepEqual([...open({'cf.theme':'1'}).classes],['dark'])
const store={}
let app=open(store)
app.run('page=2;draw()')
app.field('search').value='kávé';app.field('search').oninput()
const list=app.node('#list').innerHTML
assert(list.includes('Kávézó')&&!list.includes('Lakhatás'))
app.node('#list').innerHTML='';app.run('draw()')
assert.equal(app.field('search').value,'kávé')
assert.equal(app.node('#list').innerHTML,list)
app.run('page=0;draw();page=2;draw()')
assert.equal(app.field('search').value,'')
app.node('#theme').onclick();app.node('#mask').onclick()
app=open(store)
assert.deepEqual([...app.classes],['dark','mask'])
assert.equal(app.node('#mask').attributes['aria-checked'],'true')
app.node('#theme').onclick();app=open(store)
assert.deepEqual([...app.classes],['mask'])
console.log('Filters and display settings are kept')
