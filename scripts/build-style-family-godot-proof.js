import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { unzipSync } from 'fflate'
const output=resolve(process.argv[2]??'output/style-family-godot')
const kits=resolve(process.argv[3]??'output/linked-style-families')
mkdirSync(output,{recursive:true})
cpSync(new URL('./fixtures/style-family-godot/',import.meta.url),output,{recursive:true})
for(let i=1;i<=8;i++) {
  const key='family-'+i
  const folder=resolve(output,'kits',key)
  mkdirSync(resolve(folder,'png'),{recursive:true})
  mkdirSync(resolve(folder,'svg'),{recursive:true})
  const files=unzipSync(readFileSync(resolve(kits,key+'.zip')))
  for(const [name,data] of Object.entries(files)) {
    if(!/^(asset\.json|(png|svg)\/(flat|cartoon|wash|ink|neon)\.(png|svg))$/.test(name))
      throw Error('Unrecognized style pack entry '+name)
    writeFileSync(resolve(folder,name),data)
  }
}
console.log(execFileSync(process.env.GODOT_BIN??'godot',['--headless','--path',output,'--','--verify-style-pack'],
  {encoding:'utf8',timeout:30000}))
