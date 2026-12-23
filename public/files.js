function exportCsv(){
 const cell=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,m=>typeof v==='number'?m:"'"+m).replaceAll('"','""')+'"'
 const data=[['Dátum','Megnevezés','Összeg','Számla','Kategória','Célszámla','Dokumentum'],...filtered().map(e=>[e.date,e.label,e.kind==='transfer'?e.amount:net(e),accounts[e.account].name,categories[e.category],e.kind==='transfer'?accounts[e.target].name:'',e.url||''])]
 download('CaptainFolio.csv','\uFEFF'+data.map(row=>row.map(cell).join(';')).join('\r\n'),'text/csv;charset=utf-8')
}
function csvRows(text){
 const rows=[],sep=text.split('\n')[0].includes(';')?';':','
 let quoted=false,field='',row=[]
 text=text.replace(/^\uFEFF/,'').replaceAll('\r\n','\n')+'\n'
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted
  }else if(!quoted&&(c===sep||c==='\n')){
   row.push(field.trim());field=''
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else field+=c
 }
 if(quoted||rows.length<2||rows.length>10001)throw Error('Érvénytelen CSV vagy túl sok sor.')
 return rows
}
function importCsv(){
 const file=document.createElement('input')
 file.type='file';file.accept='.csv'
 file.onchange=async()=>{
  if(!file.files[0])return
  try{
   if(file.files[0].size>3000000)throw Error('A fájl legfeljebb 3 MB lehet.')
   const [columns,...data]=csvRows(await file.files[0].text())
   const map=(label,key,pattern)=>choice(key,label,['—',...columns],columns.findIndex(v=>pattern.test(v))+1)
   editor('CSV-import · '+data.length+' sor',map('Dátum','date',/dátum|date/i)+map('Leírás','text',/megnevezés|leírás|name|description/i)+map('Előjeles forintösszeg','value',/összeg|amount/i)+accountChoice('account','Alapértelmezett számla',0)+map('Számlanév','accountName',/^számla$/i)+map('Célszámla','destination',/^célszámla$/i)+map('Kategória','group',/^kategória$/i)+map('Dokumentum','link',/^dokumentum$/i)+'<small>UTF-8 · ÉÉÉÉ-HH-NN · negatív összeg a kiadás. Azonos tételeket kihagyunk.</small>',d=>{
    const fingerprint=e=>JSON.stringify([e.date,e.label,e.amount,e.kind,e.account,e.kind==='transfer'?e.target:null])
    const seen=new Set(entries.map(fingerprint)),items=[]
    for(const [i,row] of data.entries()){
     const get=k=>row[+d[k]-1]||''
     const date=get('date').replace(/[./]/g,'-').replace(/-$/,'').replaceAll(' ','')
     const label=get('text'),value=Number(get('value').replace(/\s|Ft/gi,'').replace(',','.'))
     const account=get('accountName')?accounts.findIndex(a=>!a.archived&&a.name===get('accountName')):+d.account
     const target=accounts.findIndex(a=>!a.archived&&a.name===get('destination'))
     const url=get('link')
     if(!validDate(date))return 'Hibás dátum a(z) '+(i+2)+'. sorban. '+dateHint
     if(account<0||get('destination')&&(target<0||target===account)||date>today||!label||label.length>60||!Number.isSafeInteger(value)||!value||Math.abs(value)>999999999||url&&!documentLink(url))return 'Ellenőrizd az oszlopokat és a(z) '+(i+2)+'. sort.'
     const group=categories.indexOf(get('group'))
     const item={date,label,url,account,amount:Math.abs(value),category:group<0?7:group,kind:target>=0?'transfer':value>0?'income':'expense'}
     if(target>=0)item.target=target
     const key=fingerprint(item)
     if(!seen.has(key)){seen.add(key);items.push(item)}
    }
    if(!items.length)return 'Nincs új tétel.'
    if(!confirm(items.length+' új tétel, '+(data.length-items.length)+' ismétlődés. Nettó változás '+money(sum(items.map(net)))+'. Beolvasod?'))return 'Az import megszakadt.'
    entries.push(...items)
   })
  }catch(error){alert(error.message)}
 }
 file.click()
}
// Small uncompressed OOXML archive, using UTF-8 inline strings and numeric cells.
function workbook(rows,title){
 const xml=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const base='http://schemas.openxmlformats.org/',sheet=base+'spreadsheetml/2006/main',rel=base+'officeDocument/2006/relationships'
 const links=(target,type)=>'<Relationships xmlns="'+base+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>'
 const files={
 '[Content_Types].xml':'<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':links('xl/workbook.xml','officeDocument'),
 'xl/workbook.xml':'<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="'+title+'" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':links('worksheets/sheet1.xml','worksheet'),
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+sheet+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="80" width="23" customWidth="1"/></cols><sheetData>'+rows.map(r=>'<row>'+r.map(v=>typeof v==='number'?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+xml(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>'
 }
 const chunks=[],directory=[],encode=t=>new TextEncoder().encode(t)
 const short=n=>[n&255,n>>>8&255],long=n=>[...short(n),...short(n>>>16)]
 let offset=0
 for(const [filename,content] of Object.entries(files)){
  const name=encode(filename),bytes=encode(content)
  let crc=-1
  for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const common=[20,0,0,0,0,0,0,0,33,0,...long(~crc),...long(bytes.length),...long(bytes.length),...short(name.length),0,0]
  const header=new Uint8Array([80,75,3,4,...common,...name])
  chunks.push(header,bytes)
  directory.push(80,75,1,2,20,0,...common,...Array(10).fill(0),...long(offset),...name)
  offset+=header.length+bytes.length
 }
 const count=Object.keys(files).length
 return new Blob([...chunks,new Uint8Array([...directory,80,75,5,6,0,0,0,0,...short(count),...short(count),...long(directory.length),...long(offset),0,0])])
}
;(globalThis.loadedParts??=[]).push('0.16.0')
