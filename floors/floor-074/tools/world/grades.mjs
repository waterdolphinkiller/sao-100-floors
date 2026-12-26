// Kamdet, local metres. v points south. Do not change the world-space gate or road nodes.
const mix = (a,b,t) => a+(b-a)*t;
function s(a,b,x) {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
function zone(u,n,x,y,w,d,fade) {
  return 1-s(0,fade,Math.max(Math.abs(u-x)-w,Math.abs(n-y)-d));
}
export const pool = {u:-36,v:-55,hw:7,hd:5,level:2.62};
export const stairs = {u:-8, start:53, flights:3, count:9, run:4.4, landing:1.4, rise:1.8};
export function grade(u,v) {
  const n=-v, side=s(12,48,Math.abs(u));
  let y=5.4*s(51,72,n)+4.1*s(110,127,n)+3.9*s(131,153,n);
  // Long rolling approaches on both sides. Keep the inn, plaza and tower entries level.
  const roll=side*(1-s(62,82,n))*s(19,36,n);
  y=mix(y,5.4*s(26,78,n)+.62*Math.sin(u*.104+n*.16),roll);
  y+=s(24,58,Math.abs(u))*s(62,104,n)*(1-s(121,155,n))*(u<0?1.55:-.82);
  y=mix(y,2.25,zone(u,n,-36,55,13,9,13));
  y=mix(y,3.45,zone(u,n,35,58,13,10,13));
  y=mix(y,5.4,1-s(23,32,Math.hypot(u+4,n-92)));
  y=mix(y,9.5,zone(u,n,-7,124,12,6,7));
  // Descend from the ridge to the preserved north gate and the coach road.
  y=mix(y,3.1,s(17,61,u)*s(82,125,n));
  y=mix(y,3.1,1-s(11,26,Math.hypot(u-66,n-146.6)));
  y=mix(y,2.85,zone(u,n,85,52,10,10,11));
  y=mix(y,0,1-s(0,9,Math.max(Math.abs(u)-17,n-51)));
  // Level the eastern abutment even where the low inn district blends in.
  return mix(y,2.25,zone(u,n,-36,55,13,3,4));
}
export function stairAt(n) {
  let y=0;
  for (let i=0;i<stairs.flights;i++) {
    const a=stairs.start+i*(stairs.run+stairs.landing);
    y+=stairs.rise*Math.min(1,Math.max(0,(n-a)/stairs.run));
  }
  return y;
}
export function gradeSurface(u,v) {
  const n=-v, a=grade(u,v);
  const k=zone(u,n,-8,61,4,9,4);
  return mix(a,stairAt(n)-.31*s(50,54,n)*(1-s(66,68,n)),k);
}
