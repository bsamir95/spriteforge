import assert from 'node:assert/strict'
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'

// Extend the exported runtime only inside a temporary proof project. The
// deliverable ZIP never includes a hidden route or test-specific movement.
const path=resolve(process.argv[2]??'output/caspian-market/caspian-market-godot.zip')
const fixture=mkdtempSync(join(tmpdir(),'sf-market-pier-'))
const godot=process.env.GODOT??'godot'
const env={...process.env,XDG_CACHE_HOME:fixture,XDG_CONFIG_HOME:fixture,XDG_DATA_HOME:fixture}
try{
  const files=unzipSync(readFileSync(path))
  const whitelist=/^(?:[\w-]+\.(?:png|json|gd|tscn|tres|godot))$/
  for(const [name,content] of Object.entries(files)) {
    assert.match(name,whitelist)
    writeFileSync(join(fixture,name),content)
  }
  const root=join(fixture,'scene-main.tscn')
  const tscn=readFileSync(root,'utf8')
  assert.match(tscn,/"res:\/\/scene-main.gd"/)
  writeFileSync(root,tscn.replace('"res://scene-main.gd"','"res://pier-verify.gd"'))
  writeFileSync(join(fixture,'pier-verify.gd'), `extends "res://scene-main.gd"

func _ready() -> void:
    super._ready()
    test_mode = true
    test_pier.call_deferred()

func test_pier() -> void:
    var start := Vector2(248,112)
    if not point_clear(start, RADIUS):
        return fail("The approach to the pier is obstructed.")
    var traveled := await step(start, Vector2.RIGHT, 38)
    if traveled.x < 60.0 or player.position.x >= 320.0:
        return fail("Player did not enter the pier cell and stop at the sea edge, x=" + str(player.position.x))
    if not blockers.any(func(entry): return entry.label == "blocked tile" and collisions.has(entry.body)):
        return fail("The pier end should stop against the water collider.")
    var off_side := await step(Vector2(302,112), Vector2.UP, 22)
    if off_side.y > -7.0 or off_side.y < -13.0:
        return fail("Player could not stop at the side of the deck.")
    var back := await step(Vector2(302,112), Vector2.LEFT, 25)
    if back.x > -35.0 or player.position.x > 280.0:
        return fail("Player could not return to the stone quay.")
    print("PASS: runtime walks from quay onto the visible deck, stops at end and side, then returns to land.")
    get_tree().quit()
`)
  const args=['--headless','--path',fixture,'--audio-driver','Dummy']
  for(const cmd of [['--editor',...args,'--import'],args]){
    const r=spawnSync(godot,cmd,{env,timeout:45000,encoding:'utf8'})
    assert.equal(r.status,0,r.error?.message??r.stdout+'\n'+r.stderr)
    if(cmd===args){
      assert.match(r.stdout,/PASS: runtime walks from quay/)
      console.log(r.stdout.trim())
    }
  }
}finally{rmSync(fixture,{force:true,recursive:true})}
