// For a few seconds after a deployment the network can answer with files of the old and the new
// release at once. Every file ends with its release number. They must all match the number that
// index.html asks for, or the page stops before it reaches the owner's data and loads again.
// This file runs before cloud.js, which reads and saves the data.
{
const wanted=[...document.querySelectorAll('script[src*="?v="]')].map(script=>script.src.split('?v=')[1]),release=wanted[0]
const complete=()=>{
 const parts=globalThis.loadedParts||[],scripts=document.querySelectorAll('script[src*="?v="]').length
 const styles=getComputedStyle(document.documentElement).getPropertyValue('--release').replace(/["'\s]/g,'')
 return parts.length===scripts&&[...parts,styles].every(part=>part===release)
}
// The app on a home screen can stay open for days, so it asks for the current release itself.
window.newRelease=async()=>{
 const answer=await fetch('./',{cache:'no-store'}),found=answer.ok&&(await answer.text()).match(/release\.js\?v=([\d.]+)/)?.[1]
 return !!found&&found!==release
}
const key='cf.reloads'
const count=value=>{try{if(value===undefined)return Number(sessionStorage.getItem(key));sessionStorage.setItem(key,value)}catch{return 9}}
const again=()=>{
 window.stop()
 document.body.classList.add('locked')
 const tries=count(),text=document.querySelector('#authText')
 document.querySelector('#login').hidden=true
 if(tries<6){
  count(tries+1)
  text.textContent='Épp frissül az alkalmazás, egy pillanat…'
  setTimeout(()=>location.reload(),1500)
 }else{
  count(0)
  text.textContent='Az alkalmazás nem töltődött be teljesen. Frissítsd az oldalt egy perc múlva.'
 }
}
;(globalThis.loadedParts??=[]).push('0.25.2')
if(release&&!complete())again()
else if(release)document.addEventListener('DOMContentLoaded',()=>{if(complete())count(0);else again()})
}
