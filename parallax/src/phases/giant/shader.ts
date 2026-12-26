/**
 * The star and the space around it, in one pass.
 * uP[0]: edge radius, progress, warmth, stir. uP[1]: heart radius, heart darkness, brightness, speed.
 * uP[2]: radii of three cast-off shells, their strength. uP[3]: flash, breath speed, second voice, quiet.
 */
export const STAR = `
vec3 cells(vec2 p, float t){
  vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.;
  for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
    vec2 g = vec2(float(x), float(y)); float h = hash(i+g);
    vec2 o = .5 + .38*sin(t*(.5+h) + 6.283*vec2(h, fract(h*7.31))); vec2 r = g + o - f; float d = dot(r,r);
    if (d < a) { b = a; a = d; id = h; } else if (d < b) b = d;
  }
  return vec3(sqrt(a), sqrt(b), id);
}
void main(){
  vec2 p = world(); float d = length(p); vec2 dir = p / max(d, 1e-4);
  float T = uT * uP[1].w; float prog = uP[0].y, warm = uP[0].z, stir = uP[0].w;
  float ragged = noise(dir*4. + T*.12) - .5 + .5*(noise(dir*11. - T*.2) - .5);
  float R = uP[0].x * (1. + (.012 + .02*prog + .02*stir) * ragged);
  float out_ = d - R;
  vec2 px = vec2(uv.x, 1.-uv.y) * uRes.xy;

  // Space, reddened by what has already left the star.
  vec3 c = vec3(.75,.8,1.) * (dust(px/26., .09) + .7*dust(px/15. + 40., .05)) * .5;
  vec2 sw = dir * 1.7 + vec2(-dir.y, dir.x) * (out_*.9);
  float gas = fbm(sw*1.6 + vec2(d*2.2 - T*.05, T*.02));
  float wisp = fbm(vec2(gas*2.2 + d*3.4 - T*.075, gas*3.) + dir*3.1);
  float fall = exp(-max(out_, 0.) * (3.1 - 1.5*prog));
  c *= 1. - .7*fall;
  c += vec3(.62,.075,.022) * fall * (.05 + pow(gas*wisp*2.3, 2.) * (1.0 + .8*prog + stir)) * uP[1].z;
  c += vec3(.75,.12,.035) * exp(-max(out_,0.)*17.) * (.34 + .22*warm + .5*uP[3].x) * uP[1].z;
  for (int i=0; i<3; i++) {
    float r = uP[2][i]; if (r < .01) continue;
    float w = r * (1. + .045*(noise(dir*1.5 + float(i)*7.) - .5) + .02*(noise(dir*7. + float(i)) - .5));
    float x = d - w; float life = clamp((2.9 - r)/1.4, 0., 1.) * smoothstep(1.02, 1.3, r);
    float shell = exp(-abs(x)*mix(26., 9., clamp(r-1., 0., 1.))) * (x > 0. ? 1. : .55 + .45*exp(x*3.));
    c += mix(vec3(.9,.16,.05), vec3(.5,.1,.28), clamp((r-1.)*.7, 0., 1.)) * shell * life * (.2 + 1.5*pow(fbm(dir*3. + r*1.5 + float(i)*3. + x*4.), 2.)*2.)*.55 * uP[2].w;
  }

  // The surface: a few enormous cells turning over, dark where the gas goes back down.
  float in_ = smoothstep(.004, -.006, out_);
  if (in_ > 0.) {
    float k = min(d / R, .9995); float z = sqrt(1. - k*k);
    vec2 q = dir * asin(k) * 1.55 + vec2(T*.012, T*.004);
    vec2 bend = vec2(fbm(q*1.5 + T*.03), fbm(q*1.5 + 9.2 - T*.025)) - .5;
    q += bend * (1.0 + .8*stir);
    vec3 v = cells(q*1.25 + 4., T*.14);
    float grain = fbm(q*5.2 + bend*4. - T*.05);
    float fine = fbm(q*15. + bend*7. + grain*2. + T*.06);
    // Hot where the gas wells up, cooling as it spreads to the lanes.
    float rise = smoothstep(-.04, .66, v.y - v.x + .22*(grain - .5));
    float heat = rise * (.5 + .4*v.z) * (.35 + .75*grain + .35*fine) + .2*(fine - .3)*grain;
    heat *= 1. + .16*warm + .9*stir + 1.2*uP[3].x;
    vec3 s = mix(vec3(.036,.0022,.0024), vec3(.36,.022,.0065), smoothstep(.0, .5, heat));
    s += mix(vec3(.95,.2,.035), vec3(.85,.12,.022), prog) * pow(max(heat - .2, 0.), 1.8) * 1.15;
    // It thins towards the middle, where the shells show through.
    float h = uP[1].x;
    s *= mix(.2, 1., smoothstep(h*.7, h*2.7, d));
    s += vec3(1.,.3,.07) * exp(-d*d/(h*h*2.6)) * mix(.5, .16, uP[1].y);
    s *= .1 + .9*pow(z, .8);
    s += vec3(1.,.21,.05) * exp((d - R)*42.) * (.14 + .36*warm + uP[3].x);
    s *= uP[1].z;
    s *= 1. - uP[1].y * (1. - smoothstep(h*.72, h*1.04, d)) * .985;
    c = mix(c, s, in_);
  }
  o = vec4(c, 1.);
}`
