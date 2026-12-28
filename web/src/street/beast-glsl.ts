import { COAT } from './beast-body.ts';
import { STREET } from './glsl.ts';
import { LAID } from './vehicle-ground.ts';

const ROOT = /* glsl */ `
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
in vec4 aSpot;
in vec4 aStep;
in vec4 aLife;
out vec3 vPos;
const float TAU = 6.2831853;
vec2 turnBy(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
}
`;

export const BEAST_VERTEX = /* glsl */ `
${ROOT}
in vec3 position;
in vec3 normal;
in vec4 aSkin;
out vec3 vNormal;
out vec3 vRest;
out vec3 vRun;
flat out ivec3 vPart;
flat out float vDice;
void main() {
  int kind = int(aStep.y), bone = int(aSkin.y), gait = int(aLife.w);
  float pose = aLife.x, dice = aLife.y, cycle = aStep.z, speed = aStep.w;
  float time = uTime + dice*19.7, phase = cycle*TAU;
  float sit = kind == 0 ? pose : 0.0, lie = kind == 3 ? pose : 0.0, rear = kind == 4 ? pose : 0.0;
  float go = speed > 0.0 ? 1.0 - max(sit,max(lie,rear)) : 0.0;
  float fly = kind == 4 && speed > 4.0 ? go : 0.0;
  vec3 p = position/max(aLife.z,0.001), n = normal;
  vRest = p;
  vDice = dice;
  vPart = ivec3(kind,bone,int(aSkin.x));
  float t = aSkin.z, side = sign(p.x);
  float bob = go*(gait == 2 ? .068*sin(phase) : (.019+.019*float(gait))*cos(phase*2.0));
  float breath = .009*sin(time*2.24);
  float pitch = .49*sit + .87*rear + go*(gait == 2 ? .102 : .024)*sin(phase);
  vec2 pivot = vec2(.54*sit-.4*rear,.78);
  float fall = .478*lie;
  bool leg = bone >= 1 && bone <= 4;
  float trunk = leg ? smoothstep(.095,.735,p.z) : 1.0;
  if (bone == 0) p.x *= 1.0+breath;
  if (bone == 5 || bone == 6 || bone == 7 || bone == 8 || bone == 11) {
    float head = bone == 5 ? smoothstep(.21,.94,t) : 1.0;
    float yaw = (.19*sin(time*.83)+.12*sin(time*1.53))*(1.0-.79*go)*head;
    float nod = (.047*sin(time*1.82)+.058*go*cos(phase*2.0)-.32*sit-.49*rear)*head;
    if (bone == 7) p.x += side*t*(.047*sin(time*3.4+side)*smoothstep(.34,.93,sin(time*1.9+side)));
    if (bone == 8 && kind == 2) p.xz += vec2(.016*sin(time*6.8),.012*cos(time*6.8)-.008);
    if (bone == 11) p.yz += vec2(-.047,.026*sin(time*6.0+p.z*17.0))*t;
    vec2 hinge = kind == 0 ? vec2(.91,1.04) : kind == 3 ? vec2(.94,1.23) : vec2(.743,1.19);
    p.yz = hinge + turnBy(p.yz-hinge,nod);
    n.yz = turnBy(n.yz,nod);
    p.xy = vec2(0,hinge.x-.09)+turnBy(p.xy-vec2(0,hinge.x-.09),yaw);
    n.xy = turnBy(n.xy,yaw);
  }
  if (bone == 9) {
    p.x += t*(kind == 2 ? .019 : .135)*sin(time*2.7+phase*go-3.2*t);
    if (kind == 3) p.yz = vec2(-.6,.872)+turnBy(p.yz-vec2(-.6,.872),-.942*lie*t);
    if (kind == 4) p.yz = vec2(-.58,.89)+turnBy(p.yz-vec2(-.58,.89),-.9*go*t);
  }
  if (bone == 10) {
    float open = max(fly,rear), x = abs(p.x)-.14;
    float beat = .27+.62*cos(phase-.72*x)+.14*t*sin(phase-x);
    vec2 wing = turnBy(vec2(x,p.z-1.0),mix(beat,.75,rear));
    vec3 folded = vec3(.17+.56*(p.z-.93)+.029*t,.337-.512*x+.54*(p.y-.29),.96-.102*x+.483*(p.y-.29)+.243*(p.z-1.0));
    p = mix(folded,vec3(.14+wing.x,p.y,1.0+wing.y),open);
    p.x *= side;
    n.xz = turnBy(n.xz,side*mix(-1.32,beat,open));
  }
  vec2 body = pivot + turnBy(p.yz-pivot,pitch) + vec2(0,bob+breath-fall);
  if (leg) {
    bool fore = bone < 3;
    float offset = gait == 2 ? (side > 0.0 ? .128 : 0.0) : (side > 0.0 ? .5 : 0.0);
    if (fore) offset += kind == 3 ? .025 : gait == 0 ? .25 : gait == 1 ? .5 : .437;
    float f = fract(cycle+offset), duty = gait == 0 ? .61 : gait == 1 ? .422 : .31;
    float stride = gait == 0 ? 1.38 : gait == 1 ? 2.04 : 3.1;
    float swing = clamp((f-duty)/max(1.0-duty,.01),0.0,1.0);
    float lift = sin(3.14159265*swing);
    float dy = stride*(duty*.5-f+smoothstep(0.0,1.0,swing));
    float dz = lift*lift*(gait == 0 ? .123 : gait == 1 ? .205 : .338);
    float joint = sin(trunk*3.14159);
    vec2 paw = p.yz+go*vec2(dy+joint*lift*(fore?.17:-.18),dz);
    if (fore) paw += rear*vec2(-.129+.283*joint,.872+side*.091);
    else paw += sit*vec2(.41+.225*joint,-.296*trunk);
    paw += lie*vec2((fore?-.367:.381)*(1.0-1.64*joint),-.52*trunk);
    p.yz = mix(paw,body,trunk);
    if (kind == 3) {
      float fold = smoothstep(.08,.37,vRest.z)-smoothstep(.37,.714,vRest.z);
      vec2 bent = vec2(vRest.y+(fore?-1.0:1.0)*(.391*(1.0-trunk)-.244*fold),.035+.176*vRest.z+.126*smoothstep(.46,.78,vRest.z));
      p.yz = mix(p.yz,mix(bent,body,smoothstep(.46,.76,vRest.z)),lie);
    }
  } else p.yz = body;
  n.yz = turnBy(n.yz,pitch*trunk);
  if (bone == 9 && kind == 0) {
    float a = 3.48*t - 1.61, r = .36 + .091*t;
    vec3 curled = vec3(r*cos(a),-.247+r*sin(a)+.555*t,.107+.178*exp(-10.0*t));
    curled.xy += vRest.x*vec2(cos(a),sin(a));
    curled.z += vRest.z-(.86-.67*sin(2.26*t)+.094*sin(6.0*t));
    p = mix(p,curled,sit);
  }
  p.xy = turnBy(p.xy,-aSpot.w);
  n.xy = turnBy(n.xy,-aSpot.w);
  vNormal = n;
  vRun = vec3(aSkin.zw,p.z*aStep.x);
  vec4 at = modelMatrix*vec4(aSpot.xyz+p*aStep.x,1.0);
  vPos = at.xyz;
  gl_Position = projectionMatrix*(viewMatrix*at);
}
`;

export const BEAST_FRAGMENT = /* glsl */ `
in vec3 vPos;
in vec3 vNormal;
in vec3 vRest;
in vec3 vRun;
flat in ivec3 vPart;
flat in float vDice;
out vec4 fragColour;
${STREET}
float fleece(vec2 p) {
  vec2 q = floor(p);
  float d = 1.0;
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) {
    vec2 b = q+vec2(i,j);
    vec2 u = p-b-.18-.64*vec2(hash(b),hash(b+43.7));
    d = min(d,dot(u,u));
  }
  return sqrt(max(d,0.0));
}
void main() {
  int k = vPart.x, bone = vPart.y, ink = vPart.z;
  vec3 p = vRest, n = vNormal*(gl_FrontFacing ? 1.0 : -1.0)/max(length(vNormal),.0001);
  vec2 uv = vPos.xy*uWrap;
  float dist = length(vPos-uEye), detail = 1.0-smoothstep(8.0,31.0,dist);
  vec2 st = vec2(p.y+.72*p.x,p.z+.55*p.x);
  vec4 grain = texture(uNoise,st*vec2(2.1,5.7)+vDice);
  float f = grain.w-.5, t = vRun.x;
  vec3 cream = vec3(.79,.741,.638), coal = vec3(.021,.016,.014);
  vec3 c = k==0 ? vec3(.414,.394,.367) : k==1 ? vec3(.544,.319,.144) : k==2 ? vec3(.713,.6,.419) :
           k==3 ? (vDice<.2 ? cream : vec3(.358,.154,.054)) : k==4 ? vec3(.577,.604,.63) : vec3(.258,.216,.185);
  if (ink == ${COAT.fur}) {
    if (bone == 0 || bone == 5) c = mix(cream,c,smoothstep(.52,.693,p.z+.049*f));
    if (k == 0) {
      vec2 q = vec2(p.y,p.z+abs(p.x)*.56);
      q += .014*(grain.xy-.5)+.019*sin(q.yx*27.0+q*8.0);
      bool small = (bone>=1 && bone<=4) || bone==6 || bone==7;
      if (small) q = vec2(p.x+p.y*.74,p.z-.33*p.y);
      q *= small?13.9:7.25;
      float d = fleece(q+vDice);
      float gaps = fleece(q*1.92+13.3);
      float spot = small ? 1.0-smoothstep(.164,.284,d) : smoothstep(.141,.227,d)*(1.0-smoothstep(.343,.415,d))*smoothstep(.136,.31,gaps);
      if (bone==0 || bone==5) {
        spot *= smoothstep(.505,.684,p.z+.05*f);
        c = mix(vec3(.82,.814,.765),c,smoothstep(.50,.727,p.z));
      }
      if (bone==6) {
        vec2 eye = (vec2(abs(p.x),p.z)-vec2(.092,1.085))*vec2(17,21);
        float mask = smoothstep(1.1,1.49,length(eye));
        c = mix(cream,c,mask);
        spot *= mask;
      }
      if (bone==9) spot = 1.0-smoothstep(.12,.29,abs(fract(t*8.3+.9*p.x+.07*f)-.5));
      c = mix(c,coal,spot*detail*.935);
    }
    if (k==2) {
      if ((bone>=1 && bone<=4 && p.z<.55) || (bone>=6 && bone<=8)) c = vec3(.071,.033,.019);
      else {
        float curl = fleece((p.yz+.54*p.x*vec2(1,-1))*17.0+.25*grain.xy);
        c *= 1.0+detail*(.153*sin(12.0*curl)-.28*curl);
      }
    }
    if (k==1 && bone==6) c *= 1.0-.36*smoothstep(1.10,1.23,p.y);
    if (k==5 && bone==0) c = mix(c,coal,(1.0-smoothstep(.018,.048,min(abs(p.x),abs(p.y-.33))))*smoothstep(.687,.944,p.z));
  } else if (ink==${COAT.milk}) c=cream;
  else if (ink==${COAT.iris}) c=k==0?vec3(.22,.334,.264):vec3(.117,.051,.012);
  else if (ink==${COAT.eye}) c=vec3(.002);
  else if (ink==${COAT.nose}) c=k==0?vec3(.187,.069,.063):vec3(.074,.058,.052);
  else if (ink==${COAT.ear}) c=vec3(.172,.089,.068);
  else if (ink==${COAT.horn}) c=mix(k==1?vec3(.66,.47,.228):vec3(.173,.092,.044),vec3(.64,.48,.29),t)*(.81+.18*sin(109.0*t));
  else if (ink==${COAT.bow}) c=vec3(.658,.009,.017);
  else if (ink==${COAT.hair}) {
    c=k==4?vec3(.547,.596,.656):k==3?c*.676:coal;
    c*=.78+.41*texture(uNoise,vec2((p.x+p.y)*6.0,p.z*.47)).w;
  }
  else if (ink==${COAT.box}) {
    c=vec3(.009,.405,.383);
    vec2 q = vec2((abs(p.x)+abs(p.y))*6.0,(p.z-1.13)*6.0);
    q.x = abs(fract(q.x)-.5);
    vec2 horn = q-vec2(.225,.014);
    float a = atan(horn.y+.00001,horn.x+.00001);
    float band = abs(length(horn)-(.117+.018*a));
    if (horn.x<0.0 && horn.y<0.0) band=min(band,abs(length(horn)-(.23+.018*a)));
    if (min(band,abs(q.x-.053))<.031 && abs(q.y)<.19 || abs(abs(q.y)-.244)<.015) c=cream;
    if(abs(p.z-1.285)<.008) c*=.19;
  } else if (ink==${COAT.rug}) {
    vec2 q=abs(fract(vec2(p.y+abs(p.x)*.47,p.z)*5.6)-.5);
    float d=q.x+q.y;
    c=d<.2 || d>.72?vec3(.022,.038,.103):vec3(.433,.032,.017);
    if(abs(d-.34)<.064 || abs(fract(p.z*11.2)-.5)<.052) c=vec3(.72,.369,.057);
  } else if (ink==${COAT.feather}) {
    c=mix(vec3(.804,.81,.804),vec3(.816,.495,.126),smoothstep(.784,.94,t));
    c*=.82+.16*t+.1*cos(9.0*vRun.y)+.048*sin(165.0*t-13.0*abs(vRun.y));
  } else c=coal;
  c *= 1.0+detail*.34*f;
  n.xy += detail*.116*(grain.xy-.5);
  n /= max(length(n),.0001);
  c = mix(c,vec3(.83,.865,.9),.49*snowAt(vPos.z,grain.z)*smoothstep(.47,.96,n.z));
  float shade = (.54+.46*smoothstep(.0,.73,vRun.z))*corner(texture(uPlace,uv).b);
  float sun = shadowAt(vPos,n)*cloudShade(vPos);
  c *= daylight(n,.89,sun,shade)+lampsAt(uv,vRun.z)*shade;
  c *= mix(1.0,.45+.55*uDim,uNight);
  fragColour=vec4(air(c,vPos),1.0);
}
`;

export const SPOT_VERTEX = /* glsl */ `
${ROOT}
in vec2 aCorner;
out vec2 vLocal;
void main() {
  vLocal = aCorner;
  vec2 d = turnBy(aCorner*vec2(.57,aStep.y==0.0?1.47:1.12)*aStep.x,-aSpot.w);
  vec4 p = modelMatrix*vec4(aSpot.xyz+vec3(d,.017+dot(d,aLife.zw)),1);
  vPos = p.xyz;
  gl_Position = projectionMatrix*(viewMatrix*p);
}
`;
export const SPOT_FRAGMENT = /* glsl */ `
in vec2 vLocal;
in vec3 vPos;
${LAID}
void main() {
  float d = exp(-4.5*dot(vLocal,vLocal));
  lay(vPos,1.0-.73*d,1.0-.65*d,vec3(0),vec3(0));
}
`;
