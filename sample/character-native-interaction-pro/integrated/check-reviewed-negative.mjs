import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
const outArg=process.argv[2];assert.ok(outArg)
const out=resolve(outArg);fs.mkdirSync(out,{recursive:true})
const dir='sample/character-native-interaction-pro/',reviewfile=dir+'integrated/fish-chop-review.json',review=JSON.parse(fs.readFileSync(reviewfile))
const base=[dir+'integrated/plant-harvest/interaction-actions.spriteforge',dir+'integrated/plant-harvest/proof.json']
const sources=[['fish-right','fish'],['fish-wait-reel-right','fish-wait-reel'],['chop-right','chop']].map(([folder,name])=>[dir+folder+'/'+name+'.spriteforge',dir+folder+'/proof.json'])
const merger='sample/character-native-field-pro/integrated/merge-field-actions.mjs'
const variants=[
 ['duplicate action',r=>r.actions.push(structuredClone(r.actions[0]))],
 ['unreviewed donor hash',r=>r.actions[0].donorHash='0'.repeat(64)],
 ['wrong native event',r=>r.actions[0].event='false_cast'],
 ['wrong equipment role',r=>r.actions[0].layers[0]='Unknown rod'],
 ['wrong loop',r=>r.actions.find(a=>a.tag==='fish-wait').loop=false],
 ['false event in loop',r=>r.actions.find(a=>a.tag==='fish-wait').event='fishing_cast'],
]
const checks=[]
for(const [name,mutate] of variants){
 const r=structuredClone(review);mutate(r)
 const spec=join(out,name.replaceAll(' ','-')+'.json'),dest=join(out,name.replaceAll(' ','-'))
 fs.writeFileSync(spec,JSON.stringify(r))
 const p=spawnSync(process.execPath,[merger,dest,'--review',spec,'--base',...base,...sources.flatMap(x=>['--donor',...x])],{encoding:'utf8',timeout:90000,maxBuffer:4_000_000})
 assert.ok(!p.error,p.error?.message);assert.notEqual(p.status,0,name+' must fail');assert.ok(!fs.existsSync(dest)||fs.readdirSync(dest).length===0,name+' wrote partial artifact')
 const message=(p.stderr||p.stdout).split('\n').find(l=>l.includes('AssertionError'))??'Rejected'
 checks.push({name,rejected:true,noPartialOutput:true,message})
}
fs.writeFileSync(join(out,'negative-proof.json'),JSON.stringify(checks,null,2)+'\n')
console.log('PASS '+checks.length+' reviewed merge negative cases, no partial outputs')
