import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {Engine} from '../../../core/index.js'
import {bitmap,png,blit,resize} from '../../../core/raster.js'
const prev=resolve(process.argv[2]),next=resolve(process.argv[3]),out=resolve(process.argv[4]),dirs=['down','up','right','left'],e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,r.error?.message);return r.result}
const load=dir=>{const file=readFileSync(join(dir,'worker-motion.spriteforge')),f=JSON.parse(readFileSync(join(dir,'proof.json'))),id=call('project.import_file',{data:file.toString('base64')}).id,p=e.store.load(id).p;return {f,p}}
const a=load(prev),b=load(next);const walk=bitmap(32*8,32*8),selected=bitmap(32*4,32*6),staticBoard=bitmap(32*4,32*2),all=bitmap(32*8,32*4*4),phases=[0,2,4],bg=[222,216,194,255];for(const im of [walk,selected,staticBoard,all])for(let i=0;i<im.data.length;i+=4)im.data.set(bg,i)
for(const [i,d] of dirs.entries()){
 const old=a.p.assets[a.f.group[d]],cur=b.p.assets[b.f.group[d]],oldWalk=old.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[]),curWalk=cur.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[]);assert.equal(oldWalk.length,8);assert.equal(curWalk.length,8)
 for(const [j,index]of oldWalk.entries()){blit(walk,e.store.render(old,index),j*32,i*64);blit(walk,e.store.render(cur,curWalk[j]),j*32,i*64+32)}
 for(const [row,pos]of phases.entries()){blit(selected,e.store.render(old,oldWalk[pos]),i*32,row*64);blit(selected,e.store.render(cur,curWalk[pos]),i*32,row*64+32)}
 blit(staticBoard,e.store.render(old,old.frames.findIndex(f=>f.tag==='idle')),i*32,0);blit(staticBoard,e.store.render(cur,cur.frames.findIndex(f=>f.tag==='idle')),i*32,32)
 for(const [t,tag]of ['idle','walk','run','water'].entries())for(const [j,index]of cur.frames.flatMap((f,k)=>f.tag===tag?[k]:[]).entries())blit(all,e.store.render(cur,index),j*32,(i*4+t)*32)
}
for(const [name,im]of Object.entries({walk,selected,staticBoard,all})){writeFileSync(join(out,name+'-1x.png'),png(im));writeFileSync(join(out,name+'-4x.png'),png(resize(im,im.w*4,im.h*4)))}e.store.db.close();console.log('Exact native renders, V4/V5 chronological comparisons.')
