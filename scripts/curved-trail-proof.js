import {renderCurvedTrail} from '../core/curved-trail.js'
import {png,bitmap,blit} from '../core/raster.js'
import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const recipe={width:640,height:416,seed:62,paths:[[{x:2,y:355,width:33},{x:76,y:291,width:36},{x:183,y:304,width:31},{x:260,y:190,width:28},{x:367,y:150,width:38},{x:500,y:182,width:29},{x:635,y:46,width:24}],[{x:260,y:190,width:28},{x:206,y:112,width:21},{x:92,y:92,width:17},{x:52,y:1,width:17}],[{x:367,y:150,width:30},{x:390,y:265,width:24},{x:522,y:320,width:24},{x:625,y:415,width:18}]]}
const a=renderCurvedTrail(recipe),b=renderCurvedTrail({...recipe,rendererRevision:2})
const hash=createHash('sha256').update(png(a.image)).digest('hex')
if(hash!=='bfe2c907d4baea8bf6cbf773820f4e49f07ec6fa3fc0500f113165a857272e0d') throw new Error('Changed revision 1 golden output')
writeFileSync(process.argv[2]??'curved-trail-comparison.png',png(blit(blit(bitmap(1280,416),a.image),b.image,640,0)))
console.log({legacyHash:hash,previous:a.validation,refined:b.validation})
