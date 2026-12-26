import assert from 'node:assert/strict'
import test from 'node:test'
import { renderAssetCards } from '../public/asset-library.js'

// Minimal DOM model for deterministic identity/attribute-write assertions.
// The actual Chromium script checks native focus, scrolling and raster URLs.
function fakeDocument() {
  let document
  class Node {
    constructor(tagName) {
      this.tagName=tagName
      this.ownerDocument=document
      this.children=[];this.dataset={};this.attrs=new Map();this.style={};this.className=''
      this.textContent='';this.scrollTop=0;this.srcWrites=0;this.mutations=0
      this.classList={
        contains:name=>this.className.split(/\s+/).includes(name),
        toggle:(name,enabled)=>{const classes=new Set(this.className.split(/\s+/).filter(Boolean));if(enabled)classes.add(name);else classes.delete(name);this.className=[...classes].join(' ')},
      }
    }
    setAttribute(key,value){this.attrs.set(key,value);if(key==='src')this.srcWrites++}
    getAttribute(key){return this.attrs.get(key)??null}
    get firstElementChild(){return this.children[0]??null}
    get nextElementSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1]??null}
    append(...nodes){for(const node of nodes)this.insertBefore(node,null)}
    remove(){
      if(!this.parentNode)return
      const parent=this.parentNode
      parent.children.splice(parent.children.indexOf(this),1);parent.mutations++
      this.parentNode=null
      if(this.contains(document.activeElement))document.activeElement=null
    }
    insertBefore(node,cursor){
      node.remove()
      const index=cursor?this.children.indexOf(cursor):this.children.length
      assert.ok(index>=0)
      this.children.splice(index,0,node);node.parentNode=this;this.mutations++
    }
    replaceChildren(...nodes){for(const child of [...this.children])child.remove();this.append(...nodes)}
    contains(node){return !!node&&(node===this||this.children.some(child=>child.contains(node)))}
    focus(){document.activeElement=this}
  }
  document={createElement:tag=>new Node(tag),activeElement:null}
  return document
}
const asset=(id,previewKey=id)=>({id,name:'Asset '+id,width:16,height:16,favorite:false,previewKey})
function catalog(document) {
  const container=document.createElement('section')
  let starCount=0
  const draw=(assets,items=assets,selectedId=assets[0]?.id,projectId='p',favoriteLabel='Favorite',emptyLabel='No assets')=>
    renderAssetCards(container,{projectId,assets,items,selectedId,favoriteLabel,emptyLabel,
      preview:id=>'/api/preview?projectId='+projectId+'&assetId='+id+'&v='+assets.find(a=>a.id===id).previewKey,
      makeStar:()=>{starCount++;return document.createElement('svg')},
    })
  return {container,draw,stars:()=>starCount}
}
const image=card=>card.children[0].children[0]
const star=card=>card.children[0].children[1]

test('unchanged asset selection and metadata preserve every card, image, favorite and focused node',()=>{
  const doc=fakeDocument(),{container,draw,stars}=catalog(doc),assets=['a','b','c'].map(id=>asset(id))
  draw(assets)
  const cards=[...container.children], images=cards.map(image), svg=star(cards[0]).children[0]
  cards[1].focus();container.scrollTop=100;container.mutations=0
  draw(assets,assets,'b')
  assert.deepEqual(container.children,cards)
  assert.equal(container.mutations,0)
  assert.equal(doc.activeElement,cards[1])
  assert.equal(container.scrollTop,100)
  assert.equal(cards[0].classList.contains('selected'),false)
  assert.equal(cards[1].classList.contains('selected'),true)
  assets[0]={...assets[0],name:'<New name>',favorite:true}
  draw(assets,assets,'b','p','Sevimli')
  assert.deepEqual(container.children,cards)
  assert.deepEqual(container.children.map(image),images)
  assert.deepEqual(images.map(i=>i.srcWrites),[1,1,1])
  assert.equal(stars(),3)
  assert.equal(star(cards[0]).children[0],svg)
  assert.equal(star(cards[0]).classList.contains('on'),true)
  assert.equal(star(cards[0]).getAttribute('aria-label'),'Sevimli')
  assert.equal(cards[0].children[1].textContent,'<New name>')
  assert.equal(cards[0].getAttribute('title'),'<New name> · 16 × 16')
  // Changed native pixels only change this preview URL, not the image node.
  assets[2]={...assets[2],previewKey:'revised'}
  draw(assets,assets,'b')
  assert.deepEqual(container.children,cards)
  assert.deepEqual(container.children.map(image),images)
  assert.deepEqual(images.map(i=>i.srcWrites),[1,1,2])
  assert.equal(container.mutations,0)
  assets[2]={...assets[2],previewKey:'c'}
  draw(assets)
  assert.equal(images[2].srcWrites,3)
  assert.match(images[2].getAttribute('src'),/&v=c$/)
})

test('filter retains project-local cards, updates detached metadata and keeps unaffected focus',()=>{
  const doc=fakeDocument(),{container,draw,stars}=catalog(doc),assets=['a','b','c','d'].map(id=>asset(id))
  draw(assets)
  const cards=[...container.children]
  star(cards[1]).focus()
  container.mutations=0
  draw(assets,[assets[1],assets[3]],'b')
  assert.deepEqual(container.children,[cards[1],cards[3]])
  assert.equal(container.mutations,2)
  assert.equal(doc.activeElement,star(cards[1]))
  assets[0]={...assets[0],name:'Renamed while filtered',previewKey:'new'}
  draw(assets,assets,'a')
  assert.deepEqual(container.children,cards)
  assert.equal(cards[0].children[1].textContent,'Renamed while filtered')
  assert.equal(image(cards[0]).srcWrites,2)
  assert.equal(stars(),4)
  // Changing order moves only what changed, with focus restored if affected.
  cards[3].focus()
  draw(assets,[assets[3],assets[0],assets[1],assets[2]],'d')
  assert.deepEqual(container.children,[cards[3],cards[0],cards[1],cards[2]])
  assert.equal(doc.activeElement,cards[3])
  draw(assets,[],'a')
  const empty=container.children[0]
  assert.equal(empty.tagName,'small');assert.equal(empty.textContent,'No assets')
  draw(assets,[],'a','p','Sevimli','Nəticə yoxdur')
  assert.equal(container.children[0],empty);assert.equal(empty.textContent,'Nəticə yoxdur')
  draw(assets)
  assert.deepEqual(container.children,cards)
})

test('deleted asset IDs are dropped and a new project never inherits former card nodes',()=>{
  const doc=fakeDocument(),{container,draw,stars}=catalog(doc),assets=['a','b'].map(id=>asset(id))
  draw(assets)
  const [a,b]=container.children
  draw([assets[0]])
  draw(assets)
  assert.equal(container.children[0],a)
  assert.notEqual(container.children[1],b)
  const current=[...container.children]
  container.scrollTop=999
  draw(assets,assets,'a','other')
  assert.equal(container.scrollTop,999)
  assert.ok(container.children.every(node=>!current.includes(node)))
  assert.equal(stars(),5)
  assert.ok(container.children.every(node=>image(node).getAttribute('src').includes('projectId=other')))
})
