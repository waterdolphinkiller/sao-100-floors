import * as THREE from 'three'
import { OrbitControls } from './vendor/OrbitControls.js'
import { RoomEnvironment } from './vendor/RoomEnvironment.js'
import { getSmartGltfLoader, enhanceNativePbrMaterial } from '../models/rig-loader.js'
import { visualChoice } from '../avatar/acal-compat.js'
import { characterId } from './outfit.mjs'
import { fitHem } from './hem.js'

// This scene has one pre-skinned, metre-scale character. A different model
// must never silently receive this garment correction or this save slot.
const assets = {
  'leader.glb': '1e1271543a93bf2c9212f09441b7017a8664d69aabb819e3b7370ac9bca76ad1',
  'motions.json': '40b83aecabb7270d31d9797f3413d71601b4175869ca26f9da435363b816c5c7',
}

async function load(name) {
  const response = await fetch(new URL('./assets/' + name, import.meta.url))
  if (!response.ok) throw Error('無法載入 ' + name)
  const bytes = await response.arrayBuffer()
  // SubtleCrypto is available on loopback and HTTPS.
  if (!globalThis.crypto?.subtle) throw Error('請使用 localhost、127.0.0.1 或 HTTPS')
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  if (Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') !== assets[name]) {
    throw Error('試樣版本不符 ' + name)
  }
  return bytes
}

function createMotion(actor, data) {
  const mixer = new THREE.AnimationMixer(actor)
  const actions = new Map()
  for (const raw of data.clips) {
    const clip = THREE.AnimationClip.parse(raw)
    if (clip.tracks.length !== 53 || actions.has(clip.name)) throw Error(clip.name)
    for (const track of clip.tracks) {
      if (!actor.getObjectByName(track.name.split('.')[0])) throw Error(track.name)
    }
    const action = mixer.clipAction(clip)
    if (!data.metadata[clip.name].loop) {
      action.setLoop(THREE.LoopOnce, 1)
      action.clampWhenFinished = true
    }
    actions.set(clip.name, action)
  }
  const hand = actor.getObjectByName('socket_weapon_l')
  if (!hand || hand.getObjectByName('LetterC')) throw Error('左手掛點不符')
  const letter = new THREE.Mesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xfff3d1, roughness: 0.85 }))
  letter.name = 'LetterC'
  letter.matrixAutoUpdate = false
  letter.matrix.fromArray(data.letter.socketMatrix)
  hand.add(letter)

  // Only the action identifiers come from ACAL. Animation tracks are local to this rig.
  const names = { 待機: 'Idle', 轉身: 'Turn', 持信: 'Hold' }
  const standard = { M03: 'Walk', M04: 'Run', M10: 'StopBrake' }
  for (const [label, resolved] of Object.entries({ 走: 'walk', 跑: 'run', 急停: 'stop' })) {
    const choice = visualChoice({ actionId: 'move.forward', accepted: true, phase: 'start', resolved })
    if (!standard[choice.id]) throw Error('動作對應不符')
    names[label] = standard[choice.id]
  }
  let active, label, turnStart
  const walking = action => ['Walk', 'Run'].includes(action.getClip().name)
  function play(next) {
    if (label === next) return
    const action = actions.get(names[next])
    if (!action) throw Error('未支援的預覽動作')
    if (next === '轉身') turnStart = actor.rotation.y
    action.reset().setEffectiveWeight(1).play()
    if (active) {
      if (walking(active) && walking(action)) {
        action.time = active.time / active.getClip().duration * action.getClip().duration
      }
      active.crossFadeTo(action, 0.14, false)
    }
    active = action
    label = next
  }
  play('待機')
  mixer.update(0)
  function tick(dt) {
    const clip = active.getClip()
    mixer.update(dt)
    if (label === '轉身') {
      const t = Math.min(1, active.time / data.metadata.Turn.seconds)
      actor.rotation.y = turnStart + Math.PI / 2 * t * t * (3 - 2 * t)
    }
    if (!data.metadata[clip.name].loop && active.time >= clip.duration - 1e-5) play('待機')
  }
  return { play, tick, get name() { return label } }
}

function lightRoom(scene, renderer) {
  const room = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const env = pmrem.fromScene(room, 0.04)
  scene.environment = env.texture
  scene.environmentIntensity = 0.42
  room.dispose()
  pmrem.dispose()
  scene.add(new THREE.HemisphereLight(0xfff9ee, 0xede5df, 0.88))
  function sun(color, power, x, y, z) {
    const light = new THREE.DirectionalLight(color, power)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  }
  const key = sun(0xffedd3, 2.25, 3, 7, 4)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 16 })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.003
  key.shadow.bias = -0.0002
  sun(0xc0e4ff, 1.1, -4, 2, 1)
  sun(0xffedca, 2.55, 2, 3, -4)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ opacity: 0.16, color: 0x324a52 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  floor.position.y = -0.002
  scene.add(floor)
  return () => { key.shadow.dispose(); env.dispose() }
}

export async function createStage(container) {
  const [binary, motions] = await Promise.all([load('leader.glb'), load('motions.json')])
  const { scene: model } = await getSmartGltfLoader().parseAsync(binary, '')
  const body = model.getObjectByName('Body')
  const actor = new THREE.Group()
  const scene = new THREE.Scene()
  const bounds = new THREE.Box3().setFromObject(model)
  const center = bounds.getCenter(new THREE.Vector3())
  model.position.set(-center.x, -bounds.min.y, -center.z)
  actor.add(model)
  scene.add(actor)
  actor.updateMatrixWorld(true)
  const human = new THREE.Box3().setFromObject(body, true)
  if (model.getObjectByName('Leader1692')?.userData.actor !== characterId ||
      body.skeleton.bones.length !== 52 || Math.abs(human.max.y - human.min.y - 1.692) >= 0.001) {
    throw Error('領隊角色、身高或骨架不符')
  }

  const meshes = []
  model.traverse(node => {
    if (!node.isMesh) return
    meshes.push(node)
    enhanceNativePbrMaterial(node.material)
    node.castShadow = true
    node.frustumCulled = false
  })
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.87
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const canvas = renderer.domElement
  canvas.setAttribute('aria-label', '拖曳旋轉，滾輪或雙指縮放，點選頭部或衣裝切換分區')
  container.prepend(canvas)
  const camera = new THREE.PerspectiveCamera(31, 1, 0.01, 30)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.minDistance = 0.22
  orbit.maxDistance = 7
  orbit.maxPolarAngle = 1.91
  orbit.minPolarAngle = 0.5
  const clearLights = lightRoom(scene, renderer)
  const hem = fitHem(THREE, actor)
  const motion = createMotion(actor, JSON.parse(new TextDecoder().decode(motions)))

  // Change visibility only. Do not recreate the skeleton, clock or active action.
  function dress({ wear, hat }) {
    const flags = {
      Base: true, Dress: wear !== '長衣', Coat: wear === '長衣',
      Cape: wear === '披風', Hat: hat, Pin: !hat,
    }
    model.traverse(node => {
      const slot = node.name.split('_')[0]
      if (Object.hasOwn(flags, slot)) node.visible = flags[slot]
    })
  }

  let view = '正面', previous
  function frame(next) {
    view = next
    const close = view === '近看'
    const height = close ? 0.53 : 2.22
    const angle = actor.rotation.y + ({ 近看: 0.24, 正面: 0, 側面: Math.PI / 2, 背面: Math.PI })[view]
    const distance = Math.max(height, (close ? height * 0.82 : 1.26) / camera.aspect) /
      (2 * Math.tan(camera.fov * Math.PI / 360))
    orbit.target.set(0, close ? 1.55 : 0.88, close ? 0.02 : 0)
    const direction = new THREE.Vector3(Math.sin(angle), 0.03, Math.cos(angle)).normalize()
    camera.position.copy(orbit.target).addScaledVector(direction, distance)
    orbit.update()
  }
  function closeup(on) {
    if (on && !previous) {
      previous = { view, position: camera.position.clone(), target: orbit.target.clone() }
      frame('近看')
    } else if (!on && previous) {
      view = previous.view
      camera.position.copy(previous.position)
      orbit.target.copy(previous.target)
      previous = null
      orbit.update()
    }
  }
  function zoom(factor) {
    camera.position.sub(orbit.target).multiplyScalar(factor).add(orbit.target)
    orbit.update()
  }
  function resize() {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
    frame(view)
  }
  function pick(x, y) {
    const rect = canvas.getBoundingClientRect(), ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(
      2 * (x - rect.left) / rect.width - 1, 1 - 2 * (y - rect.top) / rect.height), camera)
    const visible = meshes.filter(mesh => {
      for (let node = mesh; node; node = node.parent) if (!node.visible) return false
      return true
    })
    const [hit] = ray.intersectObjects(visible, false)
    if (hit?.point.y > 1.46) return '臉髮'
    if (hit && hit.object !== body) return '穿搭'
  }
  function render(dt) {
    motion.tick(dt)
    actor.updateMatrixWorld(true)
    hem.update()
    orbit.update()
    renderer.render(scene, camera)
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(container)
  window.addEventListener('pagehide', event => {
    if (event.persisted) return
    renderer.setAnimationLoop(null)
    observer.disconnect()
    orbit.dispose()
    clearLights()
    hem.dispose()
    scene.traverse(node => {
      if (node.isMesh) { node.geometry.dispose(); node.material.dispose() }
      if (node.isSkinnedMesh) node.skeleton.dispose()
    })
    renderer.dispose()
  })
  return {
    canvas, motion, dress, frame, closeup, zoom, pick, render,
    get view() { return view },
    loop(fn) { renderer.setAnimationLoop(fn) },
  }
}
