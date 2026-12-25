// Correlate an opt-in Engine call/execute trace with exact tool-name mentions in
// tests. A mention is deliberately not treated as execution or assertion proof.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
const [matrixPath,tracePath,outDir,suiteLogPath]=process.argv.slice(2)
const traceRaw=readFileSync(tracePath)
const rows=JSON.parse(readFileSync(matrixPath,'utf8'))
const tests=readdirSync('tests').filter(f=>f.endsWith('.test.js')).sort()
const sources=tests.map(f=>[f,readFileSync(join('tests',f),'utf8')])
const traces=new Map()
for(const line of traceRaw.toString().trim().split('\n')){
 const entry=JSON.parse(line)
 const name=entry.actualTool??entry.tool
 if(typeof name!=='string')continue
 const all=traces.get(name)??{successCalls:0,errorCalls:0,successActors:new Set(),errorActors:new Set(),errorCodes:new Set()}
 const k=entry.ok?'success':'error'
 all[k+'Calls']++
 all[k+'Actors'].add(entry.actor)
 if(entry.code)all.errorCodes.add(entry.code)
 traces.set(name,all)
}
for(const row of rows){
 const hits=traces.get(row.name)
 row.observedTestEngine=hits?{successCalls:hits.successCalls,errorCalls:hits.errorCalls,successActors:[...hits.successActors].sort(),errorActors:[...hits.errorActors].sort(),errorCodes:[...hits.errorCodes].sort()}:{successCalls:0,errorCalls:0,successActors:[],errorActors:[],errorCodes:[]}
 const quoted=[`'${row.name}'`,`"${row.name}"`,`\`${row.name}\``]
 row.staticTestRefs=sources.filter(([f,source])=>quoted.some(q=>source.includes(q))).map(([f])=>f)
 row.anyObservedSuccess=!!(row.observedTestEngine.successCalls||row.exampleRun?.status==='SUCCESS_RETURN'||row.optionalPythonProbe?.ok)
}
const log=readFileSync(suiteLogPath,'utf8')
const counters=Object.fromEntries([...log.matchAll(/^ℹ (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms) (.+)$/gm)].map(m=>[m[1],Number(m[2])]))
const stats={matrixRows:rows.length,suiteCounters:counters,traceEvents:traceRaw.toString().trim().split('\n').length,traceSha256:createHash('sha256').update(traceRaw).digest('hex'),suiteLogSha256:createHash('sha256').update(log).digest('hex'),observedTestSuccess:rows.filter(r=>r.observedTestEngine.successCalls).length,observedTestError:rows.filter(r=>r.observedTestEngine.errorCalls).length,observedAnySuccess:rows.filter(r=>r.anyObservedSuccess).length,staticTestMention:rows.filter(r=>r.staticTestRefs.length).length,noObservedSuccess:rows.filter(r=>!r.anyObservedSuccess).map(r=>r.name),traceNotes:'Call/execute events overlap; counts are not assertion totals. Exact source mentions are not execution. Smoke does not demonstrate semantic correctness.'}
writeFileSync(join(resolve(outDir),'tool-matrix.json'),JSON.stringify(rows,null,2)+'\n')
writeFileSync(join(resolve(outDir),'behavior-summary.json'),JSON.stringify(stats,null,2)+'\n')
console.log(JSON.stringify(stats,null,2))
