// MIT. ACAL joint position samples, CC BY-SA 4.0. AI assisted, human review pending.
export function readPoses(recording) {
  const bytes=Uint8Array.from(atob(recording.poses),c=>c.charCodeAt(0))
  const view=new DataView(bytes.buffer)
  const {bones,travel,steps}=recording
  if(bytes.length!==bones.length*travel.length*28)throw Error('骨架取樣不完整')
  function point(f,i,mm=[0,0,0],world=false) {
    if(!Number.isInteger(f)||!Number.isInteger(i)||!travel.hasOwnProperty(f)||!bones.hasOwnProperty(i))throw RangeError('取樣超出範圍')
    const start=(f*bones.length+i)*28, at=j=>view.getFloat32(start+j*4,true)
    const x=at(3),y=at(4),z=at(5),w=at(6)
    const [a,b,c]=mm, u=2*(y*c-z*b),v=2*(z*a-x*c),r=2*(x*b-y*a)
    return [at(0)+(a+w*u+y*r-z*v)/1000,at(1)+(b+w*v+z*u-x*r)/1000,
            at(2)+(c+w*r+x*v-y*u)/1000+(world?travel[f]:0)]
  }
  function timing(f){
    const k=steps.findLastIndex(s=>f>=s.first)
    return {index:k,id:steps[k].id,local:f-steps[k].first,distance:travel[f]}
  }
  return {point,timing}
}
