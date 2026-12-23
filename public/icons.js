// Icons that the owner can give to a pocket. The key is stored in accounts[i].icon. A pocket
// without a key shows the shield in lists and no icon on its dial.
const pocketIcons={
 shield:['Pajzs','M12 3l8 3v5q0 7-8 10-8-3-8-10V6zM8.5 12l2.5 2.5 4.5-5'],
 plane:['Repülő','M10.5 13.5L3 11l1.5-1.5 7 .5L16 5.5q2-2 3.5-1.5.5 1.5-1.5 3.5L13.5 12l.5 7L12.5 20.5l-2.5-7-3 3 .3 2L6 20l-1-3-3-1 1.5-1.3 2 .3z'],
 suitcase:['Bőrönd','M4 8h16v12H4zM9 8V4h6v4M8 8v12M16 8v12'],
 beach:['Napernyő','M3 12a9 9 0 0118 0zM12 12v7a2 2 0 004 0M12 3v0'],
 mountain:['Hegy','M2.5 19L9 7l4 7 2.5-4 6 9zM7.3 10l1.7 1.5L10.7 10'],
 tent:['Sátor','M12 5L3 20h18zM12 11l-4 9M12 11l4 9M12 5l1.5-2M12 5l-1.5-2'],
 car:['Autó','M3 17v-4l2-1 2-5h10l2 5 2 1v4zM5 12h14M6 17v2M18 17v2M7 14.5h1M16 14.5h1'],
 bike:['Bicikli','M6 13.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7M18 13.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7M6 17l3.5-7h6L12 17H6M15.5 10L18 17M14 6h2.5l-1 4M8 10h3'],
 train:['Vonat','M6 4h12v12H6zM6 10h12M9 13h.01M15 13h.01M8 16l-2 4M16 16l2 4M7.5 18.5h9'],
 house:['Ház','M3 11l9-8 9 8M5 9.5V20h14V9.5M10 20v-6h4v6'],
 sofa:['Kanapé','M5 11V7q0-2 2-2h10q2 0 2 2v4M3 11q2-1 3 1v2h12v-2q1-2 3-1v7H3zM6 18v2M18 18v2'],
 tools:['Szerszám','M14.5 6.5a4.5 4.5 0 015.5-3l-2.7 2.7 .5 2 2 .5L22 6.5a4.5 4.5 0 01-6 5.2L7.5 20a2.1 2.1 0 01-3.5-3.5l8.5-8.3a4.5 4.5 0 012-1.7z'],
 plant:['Növény','M7 15h10l-1.5 6h-7zM12 15V8M12 10q-6 0-6-6 6 0 6 6zM12 12q0-5 6-5 0 5-6 5'],
 paw:['Mancs','M12 12q-5 3-5 6.5 0 2.5 5 1.5 5 1 5-1.5 0-3.5-5-6.5zM5 10v1.5M9 5v2M15 5v2M19 10v1.5'],
 baby:['Baba','M12 4a8 8 0 100 16 8 8 0 000-16M9 11h.01M15 11h.01M9 14.5q3 3 6 0M12 4q-2 2 .5 3'],
 heart:['Szív','M12 20Q3 14 3 8.5A4.5 4.5 0 0112 7a4.5 4.5 0 019 1.5Q21 14 12 20z'],
 ring:['Gyűrű','M12 9a6 6 0 100 12 6 6 0 000-12M9 9L7.5 6 9.5 3h5l2 3L15 9M7.5 6h9'],
 gift:['Ajándék','M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7Q6 7 7 4t5 3q4-6 5-3t-5 3'],
 party:['Torta','M4 20v-7h16v7zM4 16q2 2 4 0t4 0 4 0 4 0M12 13V8M12 5.5V4M2.5 20h19'],
 health:['Egészség','M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'],
 sport:['Edzés','M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12'],
 ball:['Labda','M12 3a9 9 0 100 18 9 9 0 000-18M12 8l4 3-1.5 4.5h-5L8 11zM12 8V3M16 11l4.5-1.5M14.5 15.5l3 3.5M9.5 15.5l-3 3.5M8 11L3.5 9.5'],
 school:['Tanulás','M2 9l10-5 10 5-10 5zM6 11v5q6 4 12 0v-5M22 9v6'],
 book:['Könyv','M12 6Q8 3 3 5v14q5-2 9 1 4-3 9-1V5q-5-2-9 1zM12 6v14'],
 laptop:['Laptop','M5 5h14v10H5zM2 19h20l-2-4H4z'],
 phone:['Telefon','M7 2.5h10v19H7zM11 18.5h2'],
 camera:['Fényképező','M3 7h4l2-3h6l2 3h4v12H3zM12 9.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7'],
 game:['Játék','M7 7h10q4 0 4.5 7t-2.5 4.5q-1.5 0-3-3.5H8q-1.5 3.5-3 3.5Q2 18.5 2.5 14T7 7zM8 9.5v3M6.5 11h3M15 11h.01M17.5 11h.01'],
 music:['Zene','M9 18V5l11-2v13M9 9l11-2M6.5 15.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5M17.5 13.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5'],
 clothes:['Ruha','M8 3L2.5 7 5 11l2-1v11h10V10l2 1 2.5-4L16 3q-4 4-8 0z'],
 bag:['Vásárlás','M5 8h14l1 13H4zM8.5 8V7a3.5 3.5 0 017 0v1M8.5 12h.01M15.5 12h.01'],
 food:['Étel','M7 3v18M4 3v5q0 3 3 3t3-3V3M17 21V3q-4 2-4 9h4'],
 coffee:['Kávé','M4 9h13v6q0 5-5 5H9q-5 0-5-5zM17 10h1.5a2.5 2.5 0 010 6H17M8 3q-1 1.5 0 3M12.5 3q-1 1.5 0 3'],
 coins:['Érmék','M3 6a6 3 0 1012 0A6 3 0 103 6M3 6v5q1 3 6 3M3 11v5q1 3 6 3M9 13a6 3 0 1012 0 6 3 0 10-12 0M9 13v5q1 3 6 3t6-3v-5'],
 star:['Csillag','M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L3 9.7l6.2-.9z'],
 flag:['Cél','M5 21V4q4-2 7 0t7 0v10q-4 2-7 0t-7 0']
}
const isPocketIcon=key=>typeof key==='string'&&Object.hasOwn(pocketIcons,key)
const pocketIcon=key=>`<svg class="pocket-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${pocketIcons[isPocketIcon(key)?key:'shield'][1]}"/></svg>`
const pocketBadge=pocket=>`<div class="icon">${pocketIcon(pocket.icon)}</div>`
function setPocketIcon(id,key){
 if(isPocketIcon(key))accounts[id].icon=key
 else delete accounts[id].icon
}
// The empty choice keeps the pocket without an icon of its own.
const iconField=(current='')=>`<fieldset class="icon-field"><legend>Ikon</legend><div>${[['','Nincs saját ikon'],...Object.entries(pocketIcons).map(([key,[name]])=>[key,name])].map(([key,name])=>`<label title="${name}"><input type="radio" name="icon" value="${key}" aria-label="${name}" ${key===current?'checked':''}>${key?pocketIcon(key):'<span aria-hidden="true">–</span>'}</label>`).join('')}</div></fieldset>`
;(globalThis.loadedParts??=[]).push('0.20.0')
