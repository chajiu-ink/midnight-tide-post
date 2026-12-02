(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const scale = (a, s) => a.map(x => x * s);
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => scale(a, 1 / (Math.hypot(...a) || 1));
  const rgb = n => [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];

  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  class Mesh {
    constructor() {
      this.data = [];
    }

    face(points, color, glow = 0, normal) {
      const n = normal || unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
      const material = [...rgb(color), glow];
      for (let i = 1; i < points.length - 1; i++) {
        for (const point of [points[0], points[i], points[i+1]]) this.data.push(...point, ...n, ...material);
      }
    }

    box(x, y, z, w, h, d, color, glow = 0, angles = {}) {
      const { yaw = 0, roll = 0 } = angles;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const r = Math.cos(roll), t = Math.sin(roll);
      const points = [
        [-w/2,-h/2,-d/2], [w/2,-h/2,-d/2], [w/2,h/2,-d/2], [-w/2,h/2,-d/2],
        [-w/2,-h/2,d/2], [w/2,-h/2,d/2], [w/2,h/2,d/2], [-w/2,h/2,d/2]
      ].map(([u,v,k]) => {
        const p = r*u - t*v;
        return [x+c*p+s*k, y+t*u+r*v, z-s*p+c*k];
      });
      for (const indices of [[3,2,1,0],[4,5,6,7],[0,4,7,3],[5,1,2,6],[7,6,2,3],[0,1,5,4]]) {
        this.face(indices.map(i => points[i]), color, glow);
      }
    }

    rings(rings, colors, glow = 0) {
      const n = rings[0].length;
      for (let j = 0; j < rings.length - 1; j++) {
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n;
          const color = colors[(i + j * 3) % colors.length];
          this.face([rings[j][i], rings[j+1][i], rings[j+1][k]], color, glow);
          this.face([rings[j][i], rings[j+1][k], rings[j][k]], color, glow);
        }
      }
      if (rings[0][0][1] !== rings.at(-1)[0][1]) {
        this.face(rings[0], colors[0], glow, [0,-1,0]);
        this.face([...rings.at(-1)].reverse(), colors[0], glow, [0,1,0]);
      }
    }

    cylinder(x, y, z, bottom, top, height, color, n = 12, glow = 0, rotation = Math.PI/12) {
      const rings = [[bottom,y-height/2],[top,y+height/2]].map(([radius, level]) => {
        return Array.from({length:n}, (_, i) => {
          const angle = i * TAU / n + rotation;
          return [x + radius*Math.cos(angle), level, z + radius*Math.sin(angle)];
        });
      });
      this.rings(rings, [color], glow);
    }

    rock(x, y, z, w, h, d, colors, rng, n = 7) {
      const radii = Array.from({length:n}, () => .74 + rng() * .26);
      const offset = rng()*TAU;
      const rings = [[.68,-.5],[1,-.12],[.79,.24],[.33,.5]].map(([r,level], j) =>
        radii.map((radius,i) => {
          const a = (i+j*.11)*TAU/n + offset;
          return [x + Math.cos(a)*w*r*radius/2, y + h*(level + (rng()-.5)*.18), z + Math.sin(a)*d*r*radius/2];
        }));
      this.rings(rings, colors);
    }
  }

  function makeIsland(mesh, rng) {
    const rock = [0x263a46,0x30454f,0x21333f,0x3f5158,0x35515a,0x2a414a];
    const grass = [0x345954,0x3b6558,0x416758,0x466957,0x385f55,0x2c544e];
    const n = 27;
    const radii = Array.from({length:n}, () => .88 + rng()*.24);
    const rings = [[.72,-1.58],[.96,-.35],[1.035,.18],[.91,.88],[.79,1.05]].map(([r,y], j) =>
      radii.map((radius,i) => {
        const a = (i+j*.085)*TAU/n;
        return [r*radius*5.18*Math.cos(a), y+(rng()-.5)*.15, r*radius*4*Math.sin(a)];
      }));
    mesh.rings(rings.slice(0,4), rock);
    mesh.rings(rings.slice(3), grass);
    const inner = rings[4].map(([x,y,z],i) => {
      const s = .47 + (i % 3)*.07;
      return [x*s,1.06+(y-1)*.19,z*s];
    });
    for (let i = 0; i < n; i++) {
      const k = (i+1)%n;
      mesh.face([rings[4][i], inner[i], inner[k], rings[4][k]], grass[i%grass.length]);
      mesh.face([inner[i],[0,1.07,0],inner[k]], grass[(i+3)%grass.length]);
    }

    for (let i = 0; i < 51; i++) {
      const angle = rng()*TAU;
      const distance = .84+rng()*.28;
      const x = Math.cos(angle)*distance*5.0, z = Math.sin(angle)*distance*3.8;
      const w = .24 + rng()*1.1, y = .11 + rng()*.53;
      mesh.rock(x,y,z,w,.27+rng()*.71,w*(.58+rng()*.7),rock,rng,5);
    }

    for (let i = 0; i < 100; i++) {
      const a = rng()*TAU, r = .16+rng()*.63;
      const x = Math.cos(a)*r*5.1, z = Math.sin(a)*r*4;
      if ((x>-3.35 && x<.58 && z>-2.1 && z<1.46) || (x>1.3 && z<-.6) || (z>1 && x>-2.6 && x<1.3)) continue;
      const y = 1.02, s = .075 + rng()*.20;
      if (i%7 === 0) mesh.rock(x,y,z,s*1.7,s*1.1,s*1.6,rock,rng,5);
      else {
        mesh.cylinder(x,y+s*.27,z,s,s*.24,s*.65,grass[i%grass.length],5);
        if (i%4 === 0) mesh.cylinder(x+.03,y+s*.62,z,s*.66,.012,s*.67,0x456c65,5);
      }
    }
    for (let i=0; i<23; i++) {
      const t = i/22, x = mix(-1.55,-1.51,t)+.8*Math.sin(t*3.2);
      const z = mix(3.18,1.1,t);
      mesh.rock(x+(rng()-.5)*.62,1.08,z,.30+rng()*.36,.075,.24+rng()*.21,[0x959080,0x787b73,0xb2a58c],rng,6);
    }
  }

  function pine(mesh, x, y, z, h, rng) {
    mesh.cylinder(x,y+h*.21,z,.06,.033,h*.46,0x5f4c43,6);
    for (let i=0; i<4; i++) {
      const level = h*(.34+i*.155);
      mesh.cylinder(x+i*.026,y+level,z-i*.019,h*(.31-i*.054),.014,h*(.48-i*.051),
        [0x234854,0x2f585d,0x36635f,0x4a7565][i],7,0,rng()*TAU);
    }
  }

  function woodRail(mesh, y, coordinates, color = 0x8d7762) {
    for (let i=0; i<coordinates.length; i++) {
      const [x,z] = coordinates[i];
      mesh.box(x,y-.12,z,.09,.55,.09,color);
      if (i === 0) continue;
      const [px,pz] = coordinates[i-1];
      const dx=x-px, dz=z-pz;
      mesh.box((x+px)/2,y+.12,(z+pz)/2,Math.hypot(dx,dz),.045,.075,color,0,{yaw:-Math.atan2(dz,dx)});
    }
  }

  function lettering(mesh, text, x, y, z) {
    const glyphs = {
      T:["111","010","010","010","010"], I:["111","010","010","010","111"],
      D:["110","101","101","101","110"], E:["111","100","110","100","111"],
      P:["110","101","110","100","100"], O:["111","101","101","101","111"],
      S:["111","100","111","001","111"]
    };
    let column = 0;
    const pixel = .024;
    for (const character of text) {
      const glyph = glyphs[character];
      if (glyph) {
        glyph.forEach((row, j) => [...row].forEach((bit, i) => {
          if (bit === "1") mesh.box(x+(column+i)*pixel,y-j*pixel,z,pixel,.024,.008,0xffd8a3,.38);
        }));
      }
      column += 4;
    }
  }

  function buildPost(mesh, lights, rng) {
    const x=-1.56, z=-.16, floor=1.15, front=1.06, side=.09;
    const frame=0x41494b, casing=0xe1c09b, warm=0xffbf67;
    mesh.box(x,1.14,z,3.46,.27,2.68,0x48545b);
    mesh.box(x,1.94,z,3.22,1.58,2.43,0xb68c70);
    for (let i=0; i<12; i++) {
      const y=floor+.07+i*.125;
      const hue = [0xc3a084,0xb79175,0xc69c7e,0xc19c85][i%4];
      mesh.box(x,y,front,3.24,.105,.035,hue);
      mesh.box(side,y,z,.036,.105,2.42,hue);
    }
    for (const xx of [x-1.61,x+1.61]) {
      mesh.box(xx,1.96,front+.035,.09,1.66,.10,casing);
      mesh.box(xx,1.96,z-1.2,.09,1.66,.10,casing);
    }
    mesh.box(x,2.73,z,3.41,.11,2.6,frame);
    const left=x-1.69, right=x+1.69, peak=3.66, eave=2.75, back=z-1.38, edge=front+.21;
    mesh.face([[left,eave,edge],[right,eave,edge],[x,peak,edge]],0x987765);
    mesh.face([[right,eave,back],[left,eave,back],[x,peak,back]],0x8b7268);
    for (const sign of [-1,1]) {
      const slope = -sign*Math.atan2(peak-eave,1.77);
      for (let row=0; row<5; row++) {
        const t = (row+.5)/5;
        for (let i=0; i<9; i++) {
          mesh.box(x+sign*1.77*t,mix(peak,eave,t)+.045,mix(back,edge,(i+.5)/9),
            .423,.054,.308,[0x355b64,0x294a58,0x45636c,0x3a5361][Math.floor(rng()*4)],0,{roll:slope});
        }
      }
      mesh.box(x+sign*.91,3.2,edge+.026,1.98,.105,.068,0x7a7970,0,{roll:slope});
    }
    mesh.box(x,peak+.075,z, .14,.13,2.95,0x626c67);
    mesh.box(x-.87,3.53,z-.49,.39,.93,.39,0x82736b);
    for (let i=0; i<6; i++) mesh.box(x-.87,3.19+i*.13,z-.49,.41,.024,.41,0x524f50);
    mesh.box(x-.87,4.04,z-.49,.51,.11,.51,0x545d60);

    function window(xx, yy, zz, w, h, sideWall = false) {
      const box = (u,v,k,W,H,D,color,emission=0) => sideWall
        ? mesh.box(xx+k,yy+v,zz-u,D,H,W,color,emission)
        : mesh.box(xx+u,yy+v,zz+k,W,H,D,color,emission);
      box(0,0,.015,w+.13,h+.13,.05,frame);
      box(0,0,.045,w,h,.036,warm,.91);
      box(0,0,.073,.038,h,.028,frame);
      box(0,0,.077,w,.036,.027,frame);
      box(0,-h*.53,.075,w+.18,.066,.15,casing);
      box(0,h*.53,.068,w+.13,.048,.08,casing);
      lights.push({p:sideWall ? [xx+.13,yy,zz] : [xx,yy,zz+.13],color:0xffa64b,size:57,alpha:.24});
    }
    window(x-.94,1.96,front,.52,.55);
    window(x+.94,1.96,front,.52,.55);
    window(side,2.00,z+.46,.65,.61,true);
    window(side,2.00,z-.53,.52,.54,true);
    window(x,2.93,edge,.34,.23);
    mesh.box(x,1.74,front+.05,.65,1.14,.10,frame);
    mesh.box(x,1.74,front+.11,.54,1.04,.07,0x376060);
    mesh.box(x,1.943,front+.154,.30,.30,.016,0xffbb69,.82);
    mesh.box(x,1.945,front+.168,.026,.30,.025,frame);
    mesh.box(x+.19,1.68,front+.16,.049,.045,.037,0xe6a65d,.55);
    mesh.box(x,2.46,front+.22,1.53,.24,.072,0x283f48);
    lettering(mesh,"TIDE POST",x-.415,2.515,front+.263);

    mesh.box(x,1.17,front+.43,2.96,.137,.77,0x796655);
    for (let i=0; i<12; i++) mesh.box(x-1.373+i*.25,1.25,front+.43,.233,.05,.76,0xa18a71);
    mesh.box(x,1.12,front+.88,.97,.14,.26,0x887563);
    for (const dx of [-1.30,1.30]) {
      mesh.box(x+dx,1.81,front+.71,.088,1.18,.088,frame);
      mesh.box(x+dx,2.29,front+.52,.065,.05,.52,frame);
    }
    mesh.box(x,2.36,front+.50,2.91,.09,.88,0x5f685f);
    for(let i=0;i<20;i++) {
      mesh.box(x-1.38+i*.145,2.414,front+.53,.141,.026,.85,i%2 ? 0x5e8378 : 0xb5a588);
    }
    mesh.box(x-.97,1.36,front+.57,.35,.20,.37,0x80613f);
    mesh.box(x+.93,1.43,front+.56,.26,.38,.27,0x96574b);
    mesh.box(x+.93,1.54,front+.71,.13,.035,.014,0xe7c998,.37);
    mesh.box(x+.93,1.645,front+.56,.32,.065,.32,0x9b664d);
  }

  function buildTower(mesh, lights, rng) {
    const x=2.44, z=-1.35, y=1.09;
    mesh.cylinder(x,y+.10,z,.87,.81,.22,0x5a6568,12);
    mesh.cylinder(x,y+.24,z,.71,.68,.14,0x9b9383,12);
    const stripes = [0xcac4ac,0xbb635b,0xe4d1ae,0xbd6f62,0xd6c7ab];
    stripes.forEach((color,i) => {
      mesh.cylinder(x,y+.67+i*.73,z,.62-i*.049,.571-i*.049,.73,color,12);
    });
    for (const level of [1.05,2.49,3.92]) {
      mesh.cylinder(x,y+level,z,.632-.061*(level-.7),.632-.061*(level-.7),.032,0xede2bf,12);
    }
    mesh.box(x,y+.46,z+.57,.31,.60,.061,0x4b5b5c);
    mesh.box(x,y+.48,z+.612,.22,.44,.036,0x30454a);
    mesh.box(x+.058,y+.46,z+.64,.037,.032,.017,0xf1c780,.65);
    for (const [height,width] of [[1.49,.17],[2.66,.15],[3.45,.13]]) {
      const radius=.63-height*.066;
      mesh.box(x+.05,y+height,z+radius,width+.10,.32,.082,0x566368);
      mesh.box(x+.05,y+height,z+radius+.051,width,.22,.027,0xffcb80,.76);
    }
    const deck=y+4.02;
    mesh.cylinder(x,deck-.046,z,.51,.74,.16,0x6d827f,12);
    mesh.cylinder(x,deck+.073,z,.76,.76,.12,0x3f575e,12);
    mesh.cylinder(x,deck+.49,z,.42,.42,.70,0xffce78,10,.98,Math.PI/10);
    mesh.cylinder(x,deck+.19,z,.46,.46,.11,0x47616a,10);
    mesh.cylinder(x,deck+.84,z,.49,.49,.10,0x425863,10);
    for (let i=0; i<10; i++) {
      const a=i*TAU/10+Math.PI/10;
      mesh.box(x+.435*Math.cos(a),deck+.50,z+.435*Math.sin(a),.049,.67,.049,0x40575f);
    }
    const railing=Array.from({length:13},(_, i) => [x+.69*Math.cos(i*TAU/12),z+.69*Math.sin(i*TAU/12)]);
    woodRail(mesh,deck+.38,railing,0x82908b);
    mesh.cylinder(x,deck+1.005,z,.54,.24,.25,0x416774,12);
    mesh.cylinder(x,deck+1.197,z,.25,.031,.161,0x5d7c82,12);
    mesh.cylinder(x,deck+1.34,z,.036,.023,.20,0x9c9d82,7);
    mesh.rock(x,deck+1.49,z,.155,.15,.155,[0xffcc88],rng,7);
    lights.push({p:[x,deck+.52,z],color:0xffab50,size:160,alpha:.42, special:true});
    return [x,deck+.53,z];
  }

  function lantern(mesh, lights, x, y, z) {
    mesh.cylinder(x,y+.41,z,.084,.061,.83,0x514e48,6);
    mesh.box(x,y+.91,z,.15,.20,.14,0xffc574,.96);
    mesh.box(x,y+.79,z,.21,.057,.20,0x6f5d48);
    mesh.cylinder(x,y+1.05,z,.151,.035,.12,0x616762,6);
    lights.push({p:[x,y+.91,z],color:0xffb355,size:65,alpha:.29});
  }

  function buildPier(mesh, lights, rng) {
    for(let i=0;i<17;i++) {
      const z=2.36+i*.237;
      const y=z<3.55 ? mix(1.03,.26,(z-2.36)/1.19) : .26;
      mesh.box(-1.65+(rng()-.5)*.025,y,z,1.36,.12,.222,
        [0xaf8d6d,0x8f765d,0x9a8066,0xba9270][i%4]);
    }
    for (const x of [-2.27,-1.02]) {
      for (const z of [3.63,4.77,6.21]) {
        mesh.cylinder(x,.10,z,.075,.083,.95,0x726654,6);
        mesh.cylinder(x,.32,z,.093,.093,.09,0xada185,7);
      }
    }
    for(let i=0;i<9;i++) mesh.box(-2.68+i*.245,.26,5.91,.23,.12,.83,0x9c7e62);
    lantern(mesh,lights,-2.29,.28,4.74);
    lantern(mesh,lights,-.68,.28,5.77);
    for (let i=0; i<8; i++) {
      const x=-3.68+i*.33,z=1.49+(i%2)*.025;
      mesh.cylinder(x,1.23,z,.042,.036,.40,0x8e816d,6);
      if (i>0) mesh.box(x-.165,1.34,z,.34,.037,.047,0xb1a489);
    }
  }

  function buildBoat(mesh) {
    const outline = [[0,-1.35],[.41,-.97],[.63,-.28],[.63,.48],[.44,.98],
      [-.44,.98],[-.63,.48],[-.63,-.28],[-.41,-.97]];
    const rings = [[.71,-.19],[.97,.10],[1.03,.32],[1.07,.390]].map(([r,y]) =>
      outline.map(([x,z]) => [x*r,y,z*r]));
    mesh.rings(rings.slice(0,2),[0xa45350,0xbe6352,0x8e4140]);
    mesh.rings(rings.slice(1,3),[0x50757c,0x739497,0x486876]);
    mesh.rings(rings.slice(2),[0xd0ac7d]);
    for (let i=0;i<11;i++) {
      const z=-1.07+i*.18, w=z<-.25 ? mix(.40,1.22,(z+1.07)/.82) : 1.17;
      mesh.box(0,.402,z,w,.05,.165,[0x8a735e,0xa68a6e,0xb0966f][i%3]);
    }
    mesh.box(0,.63,.17,.82,.46,.78,0xceae88);
    mesh.box(0,.90,.18,1,.10,.89,0x435e65);
    mesh.box(.418,.677,.16,.028,.19,.49,0xffc37c,.88);
    mesh.box(.442,.675,.16,.021,.217,.045,0x514f4c);
    mesh.box(0,.687,-.23,.53,.20,.025,0xe5b276,.72);
    mesh.box(0,.694,-.251,.044,.22,.025,0x514f4c);
    mesh.cylinder(-.28,1.05,.42,.061,.051,.27,0x57575a,8);
    mesh.cylinder(0,.75,-.78,.034,.03,.70,0x96877e,7);
    mesh.box(0,1.12,-.78,.115,.10,.10,0xffca76,.92);
    mesh.box(0,.46,.78,.73,.081,.19,0xaa7959);
  }

  function buildBuoy(mesh) {
    mesh.cylinder(0,.14,0,.33,.40,.24,0x8b554e,9);
    mesh.cylinder(0,.34,0,.40,.23,.17,0xc27c60,9);
    mesh.cylinder(0,.68,0,.095,.064,.56,0x6b7976,7);
    for(const x of [-.15,.15]) mesh.box(x,.67,0,.038,.53,.043,0xb39068,0,{roll:x*.7});
    mesh.cylinder(0,.95,0,.19,.19,.071,0x74695a,8);
    mesh.cylinder(0,1.05,0,.13,.12,.15,0x9ff8de,8,1);
    mesh.cylinder(0,1.17,0,.165,.029,.113,0x4d7d78,8);
  }

  function makeScene() {
    const rng=random(117);
    const island=new Mesh(), boat=new Mesh(), buoy=new Mesh(), lights=[];
    makeIsland(island,rng);
    for(const [x,z,h] of [[-3.37,-.85,1.53],[-3.86,-.45,1.22],[-3.21,-1.78,1.82],[-2.68,-2.32,1.35],
        [.75,-2.62,1.72],[1.31,-2.69,1.25],[3.62,-.18,1.56],[3.39,-.80,1.15],[3.01,.40,1.12],
        [2.15,1.65,.80],[-3.26,1.99,.78]]) pine(island,x,1.04,z,h,rng);
    buildPost(island,lights,rng);
    const beacon=buildTower(island,lights,rng);
    buildPier(island,lights,rng);
    lantern(island,lights,.62,1.04,1.19);
    for (let i=0; i<5; i++) {
      const z=2.76+i*.24,x=.31+i*.20;
      island.rock(x,.73-i*.11,z,.75,.40,.66,[0x687571,0x566a68,0x8a8c7c],rng);
    }
    buildBoat(boat);
    buildBuoy(buoy);
    return {island,boat,buoy,lights,beacon};
  }

  const flatVertex = `
    attribute vec2 aPosition;
    varying vec2 vUV;
    void main() {
      vUV = aPosition * .5 + .5;
      gl_Position = vec4(aPosition, 0., 1.);
    }
  `;
  const grainGLSL = `
    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
  `;
  const skyFragment = `
    precision highp float;
    varying vec2 vUV;
    uniform float uAspect, uTime, uFinal, uMobile;
    ${grainGLSL}
    void main() {
      vec2 uv = vUV;
      vec2 moon = vec2(mix(.814,.835,uMobile),mix(.809,.826,uMobile));
      vec2 p = (uv-moon)*vec2(uAspect,1.);
      float radius = mix(.069,.053,uMobile);
      float r = length(p);
      vec3 col = mix(vec3(.112,.242,.291),vec3(.025,.052,.093),smoothstep(.43,1.0,uv.y));
      col += vec3(.052,.081,.096)*exp(-10.*length((uv-vec2(.68,.65))*vec2(1.1,1.9)));
      float mist = noise(uv*vec2(12.,46.)+vec2(uTime*.018,7.));
      float wisps = noise(uv*vec2(9.,48.)+vec2(2.8,-uTime*.002));
      col += vec3(.095,.144,.143)*mist*wisps*(1.-smoothstep(.53,.87,uv.y))*smoothstep(.40,.62,uv.y);
      col += vec3(.44,.43,.31)*exp(-18.*r)*smoothstep(.15,.75,uv.y);
      col += vec3(.27,.21,.11)*exp(-72.*abs(r-radius));
      vec2 grid = uv*vec2(uAspect,1.)*98.;
      vec2 cell = floor(grid);
      float seed = hash(cell);
      vec2 offset = vec2(hash(cell+21.),hash(cell+75.))*.72+.14;
      float star = exp(-70.*length(fract(grid)-offset));
      star += .32*exp(-16.*length(fract(grid)-offset));
      col += vec3(.67,.83,.90)*star*step(.84,seed)*smoothstep(.55,.8,uv.y)*(1.+.28*sin(uTime*.8+seed*80.))*smoothstep(radius,radius+.035,r);
      float surf = noise(p*85.+10.)*.48 + noise(p*215.)*.30 + noise(p*530.+16.)*.18;
      vec3 moonCol = mix(vec3(.73,.69,.53),vec3(1.0,.94,.74),smoothstep(.19,.79,surf));
      moonCol *= .88+.12*smoothstep(-radius,radius,p.y-p.x*.35);
      col = mix(col,moonCol,1.-smoothstep(radius-.001,radius+.001,r));
      if (uFinal > .001) {
        float bend = .045*sin(uv.x*6.+1.)+.02*cos(uv.x*19.-uTime*.31);
        float band = uv.y-(.83+.045*uv.x+bend);
        float vary = .32+.68*noise(vec2(uv.x*29.+uTime*.2,uv.y*3.));
        col += uFinal*vary*vec3(.14,.54,.37)*exp(-38.*abs(band))*smoothstep(.18,.45,uv.x)*(1.-smoothstep(.68,.99,uv.x));
        col += uFinal*vec3(.19,.25,.43)*exp(-62.*abs(band-.065))*(1.-smoothstep(.65,.95,uv.x));
      }
      col += (hash(gl_FragCoord.xy)-.5)*.016;
      gl_FragColor = vec4(col,1.);
    }
  `;
  const worldVertex = `
    attribute vec3 aPosition, aNormal;
    attribute vec4 aFinish;
    uniform mat4 uView;
    uniform vec3 uOffset;
    uniform float uYaw;
    varying vec3 vPosition, vNormal;
    varying vec4 vFinish;
    void main() {
      float c=cos(uYaw), s=sin(uYaw);
      vec3 p = vec3(c*aPosition.x+s*aPosition.z,aPosition.y,-s*aPosition.x+c*aPosition.z);
      vNormal = vec3(c*aNormal.x+s*aNormal.z,aNormal.y,-s*aNormal.x+c*aNormal.z);
      vFinish = aFinish;
      vPosition = p + uOffset;
      gl_Position = uView * vec4(vPosition,1.);
    }
  `;
  const surfaceFragment = `
    precision highp float;
    varying vec3 vPosition, vNormal;
    varying vec4 vFinish;
    uniform float uFinal;
    uniform vec3 uBoat;
    ${grainGLSL}
    float lamp(vec3 p, vec3 n, vec3 light, float radius) {
      vec3 d = light-p;
      return (1.-smoothstep(0.,radius,length(d))) * (.20+.80*max(0.,dot(n,normalize(d))));
    }
    void main() {
      vec3 n = normalize(vNormal), p=vPosition;
      float key = max(dot(n,normalize(vec3(-.54,.9,.12))),0.);
      float rim = max(dot(n,normalize(vec3(.55,.64,-.8))),0.);
      float fill = max(dot(n,normalize(vec3(.51,.57,.51))),0.);
      vec3 factor = vec3(.31,.44,.54) + key*vec3(.42,.42,.36)+rim*vec3(.23,.38,.46)+fill*.16;
      float light = lamp(p,n,vec3(-1.49,1.74,1.86),2.3)*.83;
      light += lamp(p,n,vec3(.48,2.,1.23),2.2)*.73;
      light += lamp(p,n,vec3(-2.28,1.19,4.74),1.9)*.84;
      light += lamp(p,n,vec3(-.68,1.19,5.77),1.65)*.74;
      light += lamp(p,n,vec3(2.44,5.67,-1.35),2.2)*(.65+uFinal*.9);
      light += lamp(p,n,uBoat+vec3(0,1.0,0),1.5)*.20;
      vec3 color = vFinish.rgb*(factor+light*vec3(.83,.45,.19));
      float ground = (1.-smoothstep(1.09,1.34,p.y))*smoothstep(.74,1.03,p.y)*max(n.y,0.);
      float houseShade = 1.-smoothstep(.80,1.23,length((p.xz-vec2(-1.36,-.19))/vec2(2.20,1.68)));
      float towerShade = 1.-smoothstep(.68,1.0,length(p.xz-vec2(2.61,-1.26)));
      color *= 1.-ground*(houseShade*.26+towerShade*.23);
      color *= mix(.68,1.,smoothstep(-.15,.95,p.y));
      color += vec3(.091,.128,.154)*(1.-smoothstep(-.13,1.1,p.y));
      color = mix(color,vFinish.rgb*1.14,vFinish.w);
      float detail = noise(p.xz*17.+p.y*vec2(13.3,9.0));
      color += (detail-.5)*.026 + (hash(gl_FragCoord.xy)-.5)*.012;
      gl_FragColor = vec4(color,1.);
    }
  `;
  const waterVertex = `
    attribute vec3 aPosition;
    uniform mat4 uView;
    varying vec2 vWorld, vScreen;
    void main() {
      gl_Position = uView*vec4(aPosition,1.);
      vWorld = aPosition.xz;
      vScreen = gl_Position.xy*.5+.5;
    }
  `;
  const waterFragment = `
    precision highp float;
    varying vec2 vWorld, vScreen;
    uniform float uTime, uAspect, uMobile, uFinal;
    uniform vec3 uBoat, uBuoy;
    ${grainGLSL}
    float shimmer(vec2 p, vec2 c, float streak, float wave) {
      vec2 d = p-c;
      float fade = exp(-abs(d.x-streak*.26)*3.0-abs(d.y)*1.14);
      return fade * (.15+.85*wave);
    }
    void main() {
      vec2 p = vWorld;
      float t = uTime;
      float y = vScreen.y;
      float ripple = sin(p.x*1.8+p.y*4.25+t*.79+sin(p.x*.86-t*.18));
      float small = sin(p.x*3.9-p.y*8.0+t*1.13);
      float broken = noise(p*vec2(1.12,2.55)+vec2(.04*t,-.13*t));
      float streak = pow(.5+.5*ripple,8.)*smoothstep(.36,.76,broken);
      float thin = pow(.5+.5*small,23.)*smoothstep(.58,.83,broken);
      float dist = length(p/vec2(5.29,3.98));
      float shoreline = dist+.034*sin(p.x*4.4)+.041*sin(p.y*3.9);
      vec3 col = mix(vec3(.055,.144,.198),vec3(.136,.299,.339),smoothstep(.02,.70,y));
      col += vec3(.041,.085,.09)*(.5+.5*ripple)*.46;
      col += vec3(.086,.184,.187)*streak + vec3(.055,.103,.111)*thin;
      col -= vec3(.05,.105,.108)*(1.-smoothstep(.93,1.68,dist));
      float foam1 = exp(-60.*abs(shoreline-1.044-.025*cos(t*.7+p.y)));
      float foam2 = exp(-72.*abs(shoreline-1.156-.034*sin(t*.58-p.x)));
      col += vec3(.17,.38,.37)*(foam1*.57 + foam2*.25)*(.42+.58*broken);
      vec2 buoy = uBuoy.xz;
      vec2 boat = uBoat.xz;
      float ring = length((p-buoy)*vec2(1.,.86));
      col += vec3(.13,.38,.34)*(.67*exp(-7.*ring)+.29*exp(-19.*abs(ring-.5-.09*sin(t*1.25))))*(.43+.57*broken);
      col += vec3(.44,.23,.085)*shimmer(p,vec2(-2.26,4.88),ripple,streak)*.58;
      col += vec3(.46,.25,.105)*shimmer(p,vec2(-.68,5.86),ripple,streak)*.53;
      col += vec3(.55,.29,.10)*shimmer(p,boat+vec2(.1,.18),ripple,streak)*.80;
      float wake = length((p-boat)*vec2(.88,.50));
      col += vec3(.14,.35,.32)*exp(-13.*abs(wake-.77))*uFinal*broken;
      float moonX = mix(.814,.835,uMobile);
      float drift = .023*sin(p.y*3.4-t*.8) + .021*(broken-.5);
      float trail = (vScreen.x-moonX)*uAspect + drift;
      float moon = exp(-abs(trail)*(17.+26.*y))*smoothstep(.045,.69,y);
      col += vec3(.47,.44,.31)*moon*(.11+.78*streak+.34*thin);
      col += vec3(.067,.24,.185)*uFinal*smoothstep(.28,.67,y)*exp(-4.5*abs(vScreen.x-.66));
      col += (hash(gl_FragCoord.xy)-.5)*.011;
      gl_FragColor = vec4(col,1.-smoothstep(.52,.722,y));
    }
  `;
  const pointVertex = `
    attribute vec3 aPosition, aColor;
    attribute vec2 aSize;
    uniform mat4 uView;
    uniform float uScale;
    varying vec4 vColor;
    void main() {
      gl_Position = uView*vec4(aPosition,1.);
      gl_PointSize = max(1.,aSize.x*uScale);
      vColor = vec4(aColor,aSize.y);
    }
  `;
  const pointFragment = `
    precision mediump float;
    varying vec4 vColor;
    void main() {
      float r = length(gl_PointCoord-.5)*2.;
      float brightness = (exp(-5.8*r)-.003)*max(0.,1.-r*r);
      gl_FragColor = vec4(vColor.rgb,brightness*vColor.a);
    }
  `;
  const beamVertex = `
    attribute vec4 aPosition;
    uniform mat4 uView;
    uniform vec3 uOrigin;
    uniform float uAngle;
    varying float vFalloff;
    void main() {
      float c=cos(uAngle),s=sin(uAngle);
      vec3 p=vec3(c*aPosition.x-s*aPosition.z,aPosition.y,s*aPosition.x+c*aPosition.z);
      vFalloff = aPosition.w;
      gl_Position = uView*vec4(p+uOrigin,1.);
    }
  `;
  const beamFragment = `
    precision mediump float;
    varying float vFalloff;
    uniform float uFinal;
    void main() {
      gl_FragColor = vec4(1.,.77,.42,vFalloff*(.035+.065*uFinal));
    }
  `;

  function cameraMatrix(eye, target, w, h, offsetX, offsetY) {
    const forward=unit(sub(eye,target));
    const right=unit(cross([0,1,0],forward));
    const up=cross(forward,right);
    return new Float32Array([
      right[0]/w,up[0]/h,-forward[0]/60,0,
      right[1]/w,up[1]/h,-forward[1]/60,0,
      right[2]/w,up[2]/h,-forward[2]/60,0,
      -dot(right,target)/w+offsetX,-dot(up,target)/h+offsetY,dot(forward,target)/60,1
    ]);
  }

  function compile(gl, vertex, fragment) {
    function shader(type, source) {
      const item=gl.createShader(type);
      gl.shaderSource(item,source);
      gl.compileShader(item);
      if (!gl.getShaderParameter(item,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(item));
      return item;
    }
    const program=gl.createProgram();
    const v=shader(gl.VERTEX_SHADER,vertex), f=shader(gl.FRAGMENT_SHADER,fragment);
    gl.attachShader(program,v);
    gl.attachShader(program,f);
    gl.linkProgram(program);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const uniforms = {};
    const attributes = {};
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++) {
      const {name}=gl.getActiveUniform(program,i);
      uniforms[name]=gl.getUniformLocation(program,name);
    }
    for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_ATTRIBUTES);i++) {
      const {name}=gl.getActiveAttrib(program,i);
      attributes[name]=gl.getAttribLocation(program,name);
    }
    return {program,uniforms,attributes};
  }

  function init(canvas, markerLayer) {
    const gl=canvas.getContext("webgl",{alpha:false,antialias:true,powerPreference:"high-performance"});
    if (!gl) throw new Error("WebGL unavailable");
    const scenery = makeScene();
    const sky=compile(gl,flatVertex,skyFragment);
    const surface=compile(gl,worldVertex,surfaceFragment);
    const water=compile(gl,waterVertex,waterFragment);
    const points=compile(gl,pointVertex,pointFragment);
    const beam=compile(gl,beamVertex,beamFragment);
    function buffer(data, stride, dynamic=false) {
      const handle=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,handle);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
      return {handle,count:data.length/stride,stride};
    }
    const quad=buffer([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1],2);
    const sea=buffer([-90,0,-90,90,0,-90,-90,0,90, -90,0,90,90,0,-90,90,0,90],3);
    const island=buffer(scenery.island.data,10);
    const boatModel=buffer(scenery.boat.data,10);
    const buoyModel=buffer(scenery.buoy.data,10);
    const glows=buffer([],8,true);
    const beamVertices=[];
    for(let i=0;i<12;i++) {
      const a=i*TAU/12,b=(i+1)*TAU/12;
      const shape = (x,v,r,falloff) => [x,Math.sin(v)*r*.48,Math.cos(v)*r,falloff];
      beamVertices.push(...shape(.27,a,.19,.9),...shape(12,a,2.0,0),...shape(12,b,2.0,0),
        ...shape(.27,a,.19,.9),...shape(12,b,2.0,0),...shape(.27,b,.19,.9));
    }
    const beamShape=buffer(beamVertices,4);
    function draw(shader, model, layout, mode=gl.TRIANGLES) {
      gl.bindBuffer(gl.ARRAY_BUFFER,model.handle);
      let offset=0;
      for (const [name,size] of layout) {
        const attribute=shader.attributes[name];
        gl.enableVertexAttribArray(attribute);
        gl.vertexAttribPointer(attribute,size,gl.FLOAT,false,model.stride*4,offset*4);
        offset+=size;
      }
      gl.drawArrays(mode,0,model.count);
      for (const [name] of layout) gl.disableVertexAttribArray(shader.attributes[name]);
    }

    const reset = {angle:.54,elevation:.53,zoom:1};
    const camera={...reset}, target={...reset};
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const stopButtons=Array.from(markerLayer.querySelectorAll("button"));
    const marks={post:[-1.48,2.18,1.59],tower:add(scenery.beacon,[.79,.13,.07])};
    const rng=random(541);
    const motes=Array.from({length:38},()=>[rng()*11-5.5,rng()*4+.2,rng()*8-2,rng()*TAU,.4+rng()]);
    let completion = null;
    let frame = 0, wakeTime = performance.now(), lastTime = wakeTime, finalGlow = 0;
    let width=0,height=0,dpr=1;
    const needle=document.getElementById("needle");

    function resize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1,1.6);
      canvas.width=Math.round(width*dpr);
      canvas.height=Math.round(height*dpr);
      gl.viewport(0,0,canvas.width,canvas.height);
    }

    function label(button, matrix, p) {
      const [x,y,z]=p;
      const u=(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])*.5+.5;
      const v=(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])*.5+.5;
      button.hidden = u<.025 || u>.975 || v<.12 || v>.95;
      button.style.left=(u*width).toFixed(1)+"px";
      button.style.top=((1-v)*height+12).toFixed(1)+"px";
    }

    function tick(now) {
      frame=requestAnimationFrame(tick);
      const elapsed=clamp((now-lastTime)/1000,0,.05);
      lastTime=now;
      const smooth=reduced.matches?1:1-Math.pow(.0009,elapsed);
      for(const key of Object.keys(camera)) camera[key]=mix(camera[key],target[key],smooth);
      if (canvas.clientWidth!==width || canvas.clientHeight!==height || Math.min(window.devicePixelRatio||1,1.6)!==dpr) resize();
      if (width===0 || height===0) return;
      const aspect=width/height;
      const mobile=width<=720;
      const halfHeight=(mobile?Math.max(7.3,6.6/aspect):6.8)/camera.zoom;
      const center=[0,1.55,.2];
      const {angle,elevation}=camera;
      const position=add(center,[Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)]);
      const matrix=cameraMatrix(position,center,halfHeight*aspect,halfHeight,mobile?0:.30,mobile?-.22:-.035);
      const t=reduced.matches?0:(now-wakeTime)/1000;
      const voyage=completion===null?0:reduced.matches?1:clamp((now-completion)/9200,0,1);
      finalGlow=mix(finalGlow,completion===null?0:1,smooth*.45);
      const eased=voyage*voyage*(3-2*voyage);
      const boat=[3.77+eased*5.4,.035+Math.sin(t*1.52)*.062,4.45+eased*1.7];
      const buoy=[-5.42,.015+Math.sin(t*1.72)*.079,2.02];
      const boatAngle=-.61-eased*1.26+Math.sin(t*.59)*.042;
      marks.boat=add(boat,[.09,1.34,.14]);
      marks.buoy=add(buoy,[0,1.45,0]);
      stopButtons.forEach(button=>label(button,matrix,marks[button.dataset.stop]));
      needle.style.transform="rotate("+((angle-.54)*-180/Math.PI)+"deg)";

      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky.program);
      gl.uniform1f(sky.uniforms.uAspect,aspect);
      gl.uniform1f(sky.uniforms.uTime,t);
      gl.uniform1f(sky.uniforms.uFinal,finalGlow);
      gl.uniform1f(sky.uniforms.uMobile,+mobile);
      draw(sky,quad,[["aPosition",2]]);

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(water.program);
      gl.uniformMatrix4fv(water.uniforms.uView,false,matrix);
      gl.uniform1f(water.uniforms.uTime,t);
      gl.uniform1f(water.uniforms.uAspect,aspect);
      gl.uniform1f(water.uniforms.uMobile,+mobile);
      gl.uniform1f(water.uniforms.uFinal,finalGlow);
      gl.uniform3fv(water.uniforms.uBoat,boat);
      gl.uniform3fv(water.uniforms.uBuoy,buoy);
      draw(water,sea,[["aPosition",3]]);
      gl.disable(gl.BLEND);

      gl.useProgram(surface.program);
      gl.uniformMatrix4fv(surface.uniforms.uView,false,matrix);
      gl.uniform1f(surface.uniforms.uFinal,finalGlow);
      gl.uniform3fv(surface.uniforms.uBoat,boat);
      for (const [model,offset,yaw] of [[island,[0,0,0],0],[boatModel,boat,boatAngle],[buoyModel,buoy,Math.sin(t*.26)*.3]]) {
        gl.uniform3fv(surface.uniforms.uOffset,offset);
        gl.uniform1f(surface.uniforms.uYaw,yaw);
        draw(surface,model,[["aPosition",3],["aNormal",3],["aFinish",4]]);
      }
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      gl.useProgram(beam.program);
      gl.uniformMatrix4fv(beam.uniforms.uView,false,matrix);
      gl.uniform3fv(beam.uniforms.uOrigin,scenery.beacon);
      gl.uniform1f(beam.uniforms.uAngle,t*(.12+finalGlow*.14)+.26);
      gl.uniform1f(beam.uniforms.uFinal,finalGlow);
      draw(beam,beamShape,[["aPosition",4]]);

      const lightData=[];
      function addPoint(p,color,size,alpha) { lightData.push(...p,...rgb(color),size,alpha); }
      const towardEye = [Math.sin(angle),.12,Math.cos(angle)];
      for(const light of scenery.lights) {
        const center = light.special ? add(light.p,scale(towardEye,.46)) : light.p;
        addPoint(center,light.color,light.size*(light.special?1+finalGlow*.53:1),light.alpha*(light.special?1+finalGlow*.78:1));
      }
      addPoint(add(boat,[-.78*Math.sin(boatAngle),1.16,-.78*Math.cos(boatAngle)]),0xffad60,64,.49);
      addPoint(add(add(buoy,[0,1.05,0]),scale(towardEye,.14)),0x6cf5d7,76,.43+.19*Math.sin(t*2.1)**2);
      for(const [x,y,z,a,speed] of motes) {
        const phase=t*speed*.52+a;
        addPoint([x+Math.sin(phase)*.24,y+Math.cos(phase*.67)*.16,z+Math.sin(phase*.55)*.34],0xcee0aa,
          5.6+finalGlow*3.4,(.28+finalGlow*.17)*Math.max(0,Math.sin(phase+a)));
      }
      gl.useProgram(points.program);
      gl.uniformMatrix4fv(points.uniforms.uView,false,matrix);
      gl.uniform1f(points.uniforms.uScale,dpr*clamp(height/850,.68,1.26)*camera.zoom);
      gl.bindBuffer(gl.ARRAY_BUFFER,glows.handle);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lightData),gl.DYNAMIC_DRAW);
      glows.count=lightData.length/8;
      draw(points,glows,[["aPosition",3],["aColor",3],["aSize",2]],gl.POINTS);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }

    const pointers=new Map();
    function pinchDistance() {
      const [a,b]=pointers.values();
      return Math.hypot(a[0]-b[0],a[1]-b[1]);
    }
    function zoom(factor) { target.zoom=clamp(target.zoom*factor,.68,1.8); }
    canvas.addEventListener("pointerdown",e=>{
      if (e.button!==0) return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
    });
    canvas.addEventListener("pointermove",e=>{
      const prev=pointers.get(e.pointerId);
      if (!prev) return;
      const before=pointers.size===2?pinchDistance():0;
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
      if (pointers.size===2) {
        if (before>0) zoom(pinchDistance()/before);
      } else if (pointers.size===1) {
        target.angle-=(e.clientX-prev[0])*.007;
        target.elevation=clamp(target.elevation+(e.clientY-prev[1])*.006,.21,1.08);
      }
    });
    for(const event of ["pointerup","pointercancel","lostpointercapture"]) {
      canvas.addEventListener(event,e=>pointers.delete(e.pointerId));
    }
    canvas.addEventListener("wheel",e=>{
      e.preventDefault();
      zoom(Math.exp(-clamp(e.deltaY,-100,100)*.0024));
    },{passive:false});
    resize();
    frame=requestAnimationFrame(tick);
    canvas.addEventListener("webglcontextlost",e=>{
      e.preventDefault();
      cancelAnimationFrame(frame);
      markerLayer.hidden=true;
      document.getElementById("render-message").hidden=false;
    });

    return {
      zoom,
      reset() {
        Object.assign(target,reset);
        target.angle=camera.angle+Math.atan2(Math.sin(reset.angle-camera.angle),Math.cos(reset.angle-camera.angle));
      },
      finish() { completion=performance.now(); },
      restart() { completion=null; }
    };
  }

  window.createTideScene=init;
})();
