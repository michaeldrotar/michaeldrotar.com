/**
 * The sun, its corona, and the shell around it. One pass: the far side of the
 * shell is seen from within, lit by the sun; the near side is cut away except
 * at the rim, where it shows dark against the light leaking out.
 *
 * uP[0]: sun radius, shell radius, share of the shell built, turn (radians)
 * uP[1]: brightness of the shell, age of the sun 0 to 1, agitation, seconds for the surface
 */
export const SUN_AND_SHELL = `
const float G = 1.6180340;
const vec3 V[12] = vec3[12](
  vec3(0,1,G), vec3(0,-1,G), vec3(0,1,-G), vec3(0,-1,-G),
  vec3(1,G,0), vec3(-1,G,0), vec3(1,-G,0), vec3(-1,-G,0),
  vec3(G,0,1), vec3(G,0,-1), vec3(-G,0,1), vec3(-G,0,-1));
const float F = 7.;
/** Hexagonal plate under a direction: its centre, and 0 at the middle to 1 at the seam. */
vec4 plate(vec3 n){
  vec3 A=vec3(0), B=vec3(0), C=vec3(0); float a=-9., b=-9., c=-9.;
  for(int i=0;i<12;i++){ float d=dot(n,V[i]);
    if(d>a){ c=b;C=B; b=a;B=A; a=d;A=V[i]; } else if(d>b){ c=b;C=B; b=d;B=V[i]; } else if(d>c){ c=d;C=V[i]; } }
  vec3 u = vec3(dot(n,cross(B,C)), dot(n,cross(C,A)), dot(n,cross(A,B)));
  u *= F/(u.x+u.y+u.z);
  vec3 r = floor(u+.5), e = abs(r-u);
  if(e.x>e.y && e.x>e.z) r.x=F-r.y-r.z; else if(e.y>e.z) r.y=F-r.x-r.z; else r.z=F-r.x-r.y;
  vec3 v = u-r;
  return vec4(normalize(r.x*A+r.y*B+r.z*C), max(abs(v.x-v.y),max(abs(v.y-v.z),abs(v.z-v.x))));
}
float idOf(vec3 c){ vec3 k=floor(c*31.+.237); return hash(k.xy+k.z*7.31); }
/** 1 where a plate has been hung. They spread in drifts rather than evenly. */
float hung(vec3 c, float id){ float h = .5*id + .5*clamp(noise(c.xy*2.3+c.z*3.1+7.)*1.5-.25,0.,1.); return smoothstep(-.004,.02, uP[0].z*1.03 - h); }
vec3 spin(vec3 n){ float s=sin(uP[0].w), c=cos(uP[0].w); n=vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z); return vec3(n.x, .94*n.y+.342*n.z, -.342*n.y+.94*n.z); }

void main(){
  vec2 w = world();
  float Rs = uP[0].y, Rn = uP[0].x, T = uP[1].w;
  vec2 p = w / Rs; float r = length(p);
  vec2 q = vec2(uv.x*uRes.x, (1.-uv.y)*uRes.y);
  // Deep space, a little warm around the star.
  float n1 = fbm(q/430. + uT*.004);
  vec3 col = vec3(.018,.026,.075)*pow(n1,1.5)*1.8 + vec3(.10,.045,.02)*n1*exp(-r*1.4);
  float open = smoothstep(.2,1.05,r);
  col += vec3(.75,.85,1.)*(dust(q/25.,.12)+.8*dust(q/14.+40.,.07))*.5*open;

  if(r < 1.){
    float z = sqrt(1.-r*r);
    float aa = F/(Rs*uCam.z)*1.5;
    vec4 b = plate(spin(vec3(p,-z)));
    float id = idOf(b.xyz), on = hung(b.xyz,id), wide = aa/max(z,.12);
    float face = 1.-smoothstep(.90-wide,.90+wide,b.w);
    float rim = smoothstep(.70,.88,b.w)*face;
    float web = smoothstep(1.-.05-wide*1.5,1.,b.w);
    // Quieter behind the board, richer towards the edge.
    float far = mix(.30,1.,smoothstep(.45,.98,r));
    float twinkle = pow(.5+.5*sin(uT*(.15+id*.35)+id*80.),24.);
    vec3 metal = mix(vec3(.17,.075,.022), vec3(.24,.13,.05), id);
    vec3 lit = metal*(.42+.7*id*id) + vec3(1.,.58,.18)*rim*.26 + vec3(1.,.66,.26)*twinkle*.42;
    lit += vec3(.5,.26,.07)*(1.-smoothstep(.0,.07,abs(b.w-.52)))*.10;
    col = mix(col, lit*mix(far*far,far,rim)*uP[1].x, on*face);
    col += vec3(.45,.3,.16)*web*(.05+.10*on)*far*uP[1].x;
    // The near side, cut away.
    float cut = smoothstep(.885,.955,r);
    if(cut > 0.){
      vec4 f = plate(spin(vec3(p,z)));
      float fi = idOf(f.xyz), fo = hung(f.xyz,fi);
      float ff = 1.-smoothstep(.88-wide,.88+wide,f.w);
      vec3 dark = vec3(.012,.012,.022) + vec3(.8,.42,.12)*smoothstep(.6,.88,f.w)*.16;
      col = mix(col, dark, cut*fo*ff);
      col += vec3(1.,.6,.2)*(1.-ff)*fo*cut*.28*uP[1].x;
    }
  } else {
    vec2 d = p/r;
    vec4 l = plate(spin(vec3(d,0.)));
    float leak = 1.-hung(l.xyz,idOf(l.xyz))*(1.-smoothstep(.72,1.,l.w)*.8);
    float ray = .55+.45*noise(vec2(atan(d.y,d.x)*16., uT*.07));
    col += vec3(1.,.55,.17)*leak*ray*exp(-(r-1.)*3.6)*.13*uP[1].x;
    col += vec3(1.,.5,.15)*exp(-(r-1.)*16.)*.07;
  }

  // The sun.
  vec2 s = w / Rn; float k = length(s);
  vec2 d = s/max(k,1e-3);
  vec3 hot = mix(vec3(1.,.62,.17), vec3(1.,.47,.10), uP[1].y);
  if(k < 1.03){
    float z = sqrt(max(0.,1.-k*k));
    vec2 m = s*(1.5-.5*z)*4.6 + vec2(T*.04,0.);
    float a1 = fbm(m + vec2(T*.03,-T*.024));
    float a2 = fbm(m*2.3 + a1*2.2 - vec2(T*.05,T*.02));
    float gran = a1*.55 + a2*.65;
    float spots = smoothstep(.62,.80,fbm(m*.42+31.-T*.006));
    float limb = pow(z,.55);
    vec3 c = mix(vec3(.55,.10,.008), hot*1.38, smoothstep(.26,.74,gran));
    c = mix(c, vec3(2.1,1.35,.48), smoothstep(.64,.92,gran)*.8);
    c *= mix(1.,.38,spots);
    c *= mix(vec3(.55,.24,.10), vec3(1.12), limb);
    c += vec3(1.,.34,.05)*pow(1.-z,3.)*.55;
    col = mix(col, c, 1.-smoothstep(.985,1.012,k));
  }
  if(k > .97 && k < 3.6){
    float h = k-1.;
    float wisps = fbm(d*2.6 + vec2(h*.9-T*.045, T*.03));
    float fine = noise(d*9. + vec2(T*.05,h*2.-T*.12));
    float corona = exp(-max(h,0.)*3.1)*(.20+.75*wisps*wisps*(.6+.8*fine));
    col += hot*corona*.85;
    // Slow arcs of fire standing on the edge.
    float tongue = smoothstep(.50,.78,fbm(d*3.4+vec2(-T*.018,T*.021)));
    float curl = .55+.45*sin(fine*7.+h*26.-T*.6);
    col += vec3(1.,.27,.05)*tongue*curl*exp(-max(h,0.)*(8.-3.*uP[1].z))*1.15*step(0.,h);
  }
  o = vec4(col,1.);
}`
