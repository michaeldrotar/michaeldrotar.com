/**
 * The hole. Every pixel follows its own ray backwards past the mass, so the
 * far side of the disc rises over the top, its underside shows below, and the
 * stars behind smear into arcs. A ray that never comes out again is black.
 *
 * uP[0]: radius of the dark in world units, disc light, roll, tilt
 * uP[1]: star density, ring light, disc clock (s), sky angle
 * uP[2]: outer edge of the disc (horizon radii), flare, sky haze, jets
 * uP[3]: warmth 0 (ember) to 1 (white hot), pulse in the ring
 */
export const HOLE = `
const float EDGE = 2.598;
float pnoise(vec2 p, float per){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  float a = mod(i.y, per), b = mod(i.y+1., per);
  return mix(mix(hash(vec2(i.x,a)), hash(vec2(i.x+1.,a)), f.x), mix(hash(vec2(i.x,b)), hash(vec2(i.x+1.,b)), f.x), f.y);
}
float streaks(float r, float th, float t){
  float w = 1.5 * pow(r, -1.5);
  float s = 0.;
  // Inner gas laps outer gas; two overlapping sheets keep it from winding up for ever.
  for (int k = 0; k < 2; k++) {
    float ph = fract(t/46. + float(k)*.5);
    float y = (th - w*(ph-.5)*46.) / 6.28318;
    float n = .55*pnoise(vec2(r*3.1 + float(k)*17., y*7.), 7.) + .3*pnoise(vec2(r*8.3 + float(k)*5., y*13.), 13.) + .15*pnoise(vec2(r*21., y*31.), 31.);
    s += n * (1. - abs(2.*ph-1.));
  }
  return s;
}
vec3 heat(float t){
  vec3 c = mix(vec3(.32,.035,.006), vec3(1.,.26,.05), smoothstep(.12,.5,t));
  c = mix(c, vec3(1.,.56,.24), smoothstep(.45,.95,t));
  return mix(c, vec3(.86,.9,1.08), smoothstep(.95,1.9,t));
}
/** Light from the disc at a point, premultiplied, with how much it hides. */
vec4 disc(float u, float phi, vec2 e, float ci, float si, bool fine){
  float r = 1./u, R0 = 2.75, R1 = uP[2].x;
  if (r < R0*.86 || r > R1) return vec4(0.);
  vec3 P = vec3(e*sin(phi), cos(phi)) * r;
  float th = atan(P.y*ci - P.z*si, P.x);
  float beta = sqrt(.5/max(r-1., 1.2));
  // One side comes towards the eye and the other goes away.
  float vz = -cos(th)*si;
  float g = sqrt(1.-beta*beta) / (1. - beta*vz) * sqrt(1.-1./r);
  float n = fine ? streaks(r, th, uP[1].z) : .5;
  float x = (r-R0)/(R1-R0);
  float body = smoothstep(R0*.86, R0*1.12, r) * pow(1.-smoothstep(.25, 1., x), 1.6);
  float lane = smoothstep(.22,.78,n);
  float temp = (.35 + .75*uP[3].x) * pow(R0/r, .72) * g * (.8+.5*n) * (1.+.35*uP[2].y);
  float I = pow(R0/r, 1.9) * pow(g, 2.6) * (.12 + 1.75*lane*lane) * body * uP[0].y;
  return vec4(heat(temp)*I*2.1, clamp(body*(.35+.75*lane)*min(1., uP[0].y*1.4), 0., .96));
}
void main(){
  float H = uP[0].x;
  vec2 w = world()/H; w.y = -w.y;
  float cr = cos(uP[0].z), sr = sin(uP[0].z);
  vec2 p = vec2(cr*w.x+sr*w.y, -sr*w.x+cr*w.y);
  float b = max(length(p), 1e-4)*EDGE;
  vec2 e = p/length(p);
  float ci = cos(uP[0].w), si = sin(uP[0].w);
  vec3 col = vec3(0.); float tr = 1.;
  float bend = 0.; bool dark = false;
  if (b > uP[2].x*1.25) bend = 2./b + 2.95/(b*b);
  else {
    float u = 0., du = 1./b, phi = 0.;
    const float h = .1;
    float cross_ = atan(ci, -si*e.y); if (cross_ < 0.) cross_ += 3.14159265;
    bool out_ = false; int hits = 0;
    for (int i = 0; i < 96; i++) {
      float u0 = u;
      u += du*h*.5; du += (-u + 1.5*u*u)*h; u += du*h*.5;
      float n = phi + h;
      if (cross_ > phi && cross_ <= n) {
        float uc = mix(u0, u, (cross_-phi)/h);
        if (uc > .02 && uc < 1. && tr > .02) {
          vec4 d = disc(uc, cross_, e, ci, si, hits < 2);
          col += tr*d.rgb; tr *= 1.-d.a;
        }
        hits++; cross_ += 3.14159265;
      }
      phi = n;
      if (u >= 1.) { dark = true; break; }
      if (u <= 0.) { out_ = true; phi -= h*u/min(u-u0, -1e-5); break; }
    }
    if (!out_) dark = true;
    bend = phi - 3.14159265;
  }
  // The ring: light that went round before it reached us.
  float off = b - EDGE;
  float near_ = 1. - .6*e.x;
  float ring = exp(-abs(off-.05)*17.) * step(-.05, off) + .16*exp(-max(off,0.)*2.4)*step(0., off);
  vec3 rc = mix(vec3(1.,.5,.2), vec3(1.,.86,.72), .35+.5*uP[3].x);
  col += rc * ring * uP[1].y * near_ * (1.+uP[3].y*1.6) * mix(.45, 1., tr);
  if (!dark && b > EDGE) {
    // Where this ray came from, as a place in the sky behind.
    float D = 15.;
    float q = b - D*bend;
    float shrink = 1. / (1. + D*(2./(b*b) + 9./(b*b*b)) * step(b, 30.) * smoothstep(EDGE*1.9, EDGE, b)*2.);
    float a = uP[1].w; vec2 s = e*q/EDGE*H; s = vec2(cos(a)*s.x - sin(a)*s.y, sin(a)*s.x + cos(a)*s.y);
    vec2 px = s*uCam.z;
    float st = dust(px/27., .15*uP[1].x) + .7*dust(px/14.+40., .10*uP[1].x) + 1.5*dust(px/61.+9., .10*uP[1].x);
    float haze = fbm(s*.42+3.) * fbm(s*.7 - 8.);
    float tint = hash(floor(px/27.)+5.);
    col += tr * mix(vec3(.6,.76,1.), vec3(1.,.82,.62), tint*tint) * st * .8 * shrink;
    col += tr * mix(vec3(.05,.09,.26), vec3(.26,.09,.13), fbm(s*.3)) * pow(haze*2.6, 2.2) * uP[2].z * shrink;
  }
  // The camera's bloom would fog the dark, so take away as much as it adds.
  if (dark) col -= tr * vec3(.017,.0105,.0075) * min(1.6, uP[0].y + 7.5*max(0., uP[1].y - 1.45));
  // Jets, along the axis of the disc.
  float ax = abs(p.x), ay = abs(p.y);
  float jet = uP[2].w * exp(-ax*ax/(.0025+.0032*ay*ay)) * exp(-ay*.6) * smoothstep(.98, 1.5, length(p)) * (.75+.5*noise(vec2(p.x*3., ay*2.4 - uP[1].z*1.6)));
  col += vec3(.45,.62,1.) * jet * mix(.35,1.,tr);
  o = vec4(col, 1.);
}`
