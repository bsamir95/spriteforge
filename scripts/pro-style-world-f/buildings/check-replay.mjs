// Compare the two actual independently authored portable projects by RGBA;
// random IDs and archive bytes are deliberately not deterministic.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const root=process.argv[2]??'sample/pro-style-world-f/buildings'
const replay=process.argv[3]??'/tmp/style-f-building-replay'
const a=JSON.parse(readFileSync(join(root,'manifest.json'))),b=JSON.parse(readFileSync(join(replay,'manifest.json')))
assert.equal(a.profileSha256,b.profileSha256);assert.deepEqual(a.profile,b.profile)
assert.equal(a.report.length,b.report.length)
for(const [i,r] of a.report.entries()){
 const q=b.report[i]
 assert.equal(r.rgbaSha256,q.rgbaSha256)
 const layer=l=>({name:l.name,sha256:l.sha256,strokes:l.strokes,allowedColors:l.allowedColors})
 assert.deepEqual(r.layers.map(layer),q.layers.map(layer))
 assert.deepEqual(r.collision,q.collision);assert.deepEqual(r.anchor,q.anchor);assert.deepEqual(r.worldFootprint,q.worldFootprint)
}
const proof={status:'PASS',composites:a.report.length,layers:a.report.reduce((n,r)=>n+r.layers.length,0),scope:'Independent new in-memory project recipe replay exact RGBA and per-layer colors, stroke counts, collision and anchor. Random project/asset/layer IDs intentionally differ.',profileSha256:a.profileSha256,recipeSha256:createHash('sha256').update(readFileSync('scripts/pro-style-world-f/buildings/recipes.mjs')).digest('hex')}
writeFileSync(join(root,'replay-proof.json'),JSON.stringify(proof,null,2)+'\n')
console.log(proof)
