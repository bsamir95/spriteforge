import {studio} from '../../../sdk.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
const sdk=studio({database:':memory:'}),out=process.argv[2],input=new URL('.',import.meta.url)
mkdirSync(out,{recursive:true})
const projectId=(await sdk.call('project.create',{name:'Blind review evidence'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
for(const id of ['provider-i','provider-j','provider-k']){
 const png=readFileSync(new URL(id+'.png',input));writeFileSync(join(out,id+'.png'),png)
 const meta=JSON.parse(readFileSync(new URL(id+'.json',input)))
 const {asset}= (await run('image.import',{name:id,png:png.toString('base64')})).result
 for(const [i,[x,y,width,height]] of meta.guards.entries()){
  await run('selection.create_mask',{assetId:asset.id,mode:'rectangle',x,y,width,height})
  await run('protected_regions.save',{assetId:asset.id,name:'Retained detail '+i})
 }
 await run('selection.create_mask',{assetId:asset.id,mode:'clear'})
 const p=await run('reference_vision.packet',{assetId:asset.id,layerId:asset.layers[0].id,mode:'color-family'})
 const {data,...packet}=p.result
 writeFileSync(join(out,id+'-packet.png'),Buffer.from(data,'base64'))
 writeFileSync(join(out,id+'-packet.json'),JSON.stringify(packet,null,2))
}
sdk.close()
