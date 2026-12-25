/* LY10 — post-traitement : bloom chaud, courbe filmique, étalonnage, vignette, brume. */
(function () {
  'use strict';
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  LY.Post = function (renderer, isTouch, G) {
    G = G || { msaa: !isTouch, bloom: 2, grain: true };
    const quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2));
    const qs = new THREE.Scene(); qs.add(quad);
    const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad.frustumCulled = false;
    const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
    const gl2 = renderer.capabilities.isWebGL2;
    const optP = Object.assign({ stencilBuffer: true }, opt);   // profondeur 24 bits (16 sinon) : plus de rayures au sol ni sur la mer vus de haut
    const main = (gl2 && G.msaa && THREE.WebGLMultisampleRenderTarget)
      ? new THREE.WebGLMultisampleRenderTarget(4, 4, optP) : new THREE.WebGLRenderTarget(4, 4, optP);
    if (main.samples !== undefined) main.samples = 4;
    const lv = [0, 1].map(() => [new THREE.WebGLRenderTarget(4, 4, opt), new THREE.WebGLRenderTarget(4, 4, opt)]);

    const bright = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, thr: { value: 0.74 } }, vertexShader: VS, depthTest: false,
      fragmentShader: `uniform sampler2D t; uniform float thr; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b));
          float k = smoothstep(thr, thr + 0.28, l); gl_FragColor = vec4(c * k, 1.0); }`
    });
    const blur = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false,
      fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 0.2270;
          c += (texture2D(t, vUv + d * 1.3846).rgb + texture2D(t, vUv - d * 1.3846).rgb) * 0.3162;
          c += (texture2D(t, vUv + d * 3.2308).rgb + texture2D(t, vUv - d * 3.2308).rgb) * 0.0703;
          gl_FragColor = vec4(c, 1.0); }`
    });
    const comp = new THREE.ShaderMaterial({
      uniforms: {
        t: { value: main.texture }, b0: { value: null }, b1: { value: null },
        bloom: { value: 0.9 }, grain: { value: G.grain ? 0.018 : 0.0 }, night: { value: 0 }, wet: { value: 0 }, flash: { value: 0 }, gold: { value: 0 }, lens: { value: 0 }, time: { value: 0 }, aspect: { value: 1 }, fx: { value: G.msaa ? 0 : 1 }, px: { value: new THREE.Vector2(1, 1) }
      }, vertexShader: VS, depthTest: false,
      fragmentShader: `uniform sampler2D t, b0, b1; uniform float bloom, grain, night, wet, flash, gold, lens, time, aspect, fx; uniform vec2 px; varying vec2 vUv;
        float lu(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
        // anticrénelage FXAA allégé (sans MSAA) : flou directionnel le long des bords détectés
        vec3 fxaa(vec2 uv){ vec3 cM = texture2D(t, uv).rgb;
          float lN = lu(texture2D(t, uv + vec2(-px.x, -px.y)).rgb), lE = lu(texture2D(t, uv + vec2(px.x, -px.y)).rgb);
          float lS = lu(texture2D(t, uv + vec2(-px.x, px.y)).rgb), lW = lu(texture2D(t, uv + vec2(px.x, px.y)).rgb), lM = lu(cM);
          float mn = min(lM, min(min(lN, lE), min(lS, lW))), mx = max(lM, max(max(lN, lE), max(lS, lW)));
          if (mx - mn < max(0.03, mx * 0.125)) return cM;
          vec2 dir = vec2(-((lN + lE) - (lS + lW)), (lN + lS) - (lE + lW));
          float rd = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((lN + lE + lS + lW) * 0.03125, 0.0078125));
          dir = clamp(dir * rd, -8.0, 8.0) * px;
          vec3 a = 0.5 * (texture2D(t, uv - dir * 0.1667).rgb + texture2D(t, uv + dir * 0.1667).rgb);
          vec3 b = a * 0.5 + 0.25 * (texture2D(t, uv - dir * 0.5).rgb + texture2D(t, uv + dir * 0.5).rgb);
          float lb = lu(b); return (lb < mn || lb > mx) ? a : b; }
        vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          // gouttes sur l'objectif : léger flou/réfraction ondulante quand il pleut fort
          vec2 dc = vUv * vec2(aspect, 1.0) * 7.0, di = floor(dc); float dh = h(di); vec2 dd = fract(dc) - 0.5 - (vec2(h(di + 3.1), h(di + 7.7)) - 0.5) * 0.5;
          float drop = smoothstep(0.86, 0.97, dh) * smoothstep(0.17, 0.05, length(dd));
          vec2 uv = vUv - lens * drop * dd * 0.06;
          vec3 c = fx > 0.5 ? fxaa(uv) : texture2D(t, uv).rgb;
          vec3 bl = texture2D(b0, vUv).rgb * 0.6 + texture2D(b1, vUv).rgb * 0.9;
          bl /= 1.0 + 0.7 * max(bl.r, max(bl.g, bl.b));   // les grandes surfaces claires ne s'éblouissent pas elles-mêmes, les petites lampes gardent leur halo
          c += bl * bloom * vec3(1.0, 0.95, 0.88);
          // bokeh nocturne : halos en disque autour des lumières vives (anneau de 8 prises sur le flou large, sans profondeur de champ)
          if (night > 0.05) { vec3 bk = vec3(0.0); vec2 rr = vec2(0.016 / aspect, 0.016);
            for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; bk += texture2D(b1, vUv + vec2(cos(a), sin(a)) * rr).rgb; }
            c += bk * 0.125 * night * 0.3 * vec3(1.0, 0.9, 0.95); }
          // courbe filmique (exposition plus forte la nuit)
          c = aces(c * mix(1.18, 1.45, night) * (1.0 + flash * 0.22));
          // étalonnage chaud : ombres brunes, hautes lumières dorées
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = mix(vec3(l), c, mix(1.12, 1.02, night));
          // plein jour : courbe en S (ombres plus denses, hautes lumières tenues) et moins de relevé chaud des ombres → plus de contraste, moins délavé
          float dk = (1.0 - night) * (1.0 - 0.6 * gold) * (1.0 - 0.5 * wet);
          c = mix(c, c * c * (3.0 - 2.0 * c), 0.42 * dk);
          c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.0 + 0.08 * dk);
          c += mix(vec3(0.018, 0.008, -0.004) * (1.0 - 0.65 * dk), vec3(0.0, 0.002, 0.008), night) * (1.0 - l);   // la nuit, les ombres tirent vers le bleu, jamais vers le brun
          c *= mix(vec3(1.0), vec3(1.015, 1.0, 0.975), smoothstep(0.4, 1.0, l));
          // brume lumineuse en bas de l'image quand c'est mouillé
          c += vec3(0.035, 0.034, 0.033) * wet * smoothstep(0.55, 0.0, vUv.y);
          // soleil rasant : voile doré dans les hautes lumières, ombres brun-violet
          c += vec3(0.07, 0.03, -0.01) * gold * smoothstep(0.25, 0.9, l);
          c = mix(c, vec3(l) * vec3(1.06, 0.95, 0.9), 0.0);
          // vignette
          vec2 q = (vUv - 0.5) * vec2(aspect, 1.0);
          c *= 1.0 - mix(0.12, 0.3, night) * smoothstep(0.55, 1.15, length(q));   // discret de jour : les bords du ciel restent bleus
          c += (h(vUv * 813.0 + time) - 0.5) * grain;
          gl_FragColor = vec4(max(c, 0.0), 1.0);
        }`
    });

    function pass(mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qs, qc); }
    const P = {
      main, comp,
      setSize(w, h, pr) {
        main.setSize(Math.floor(w * pr), Math.floor(h * pr));
        const s0 = G.bloom >= 3 ? 1.5 : G.bloom >= 2 ? 2 : 4;
        lv[0].forEach(r => r.setSize(Math.max(1, Math.floor(w / s0)), Math.max(1, Math.floor(h / s0))));
        lv[1].forEach(r => r.setSize(Math.max(1, Math.floor(w / s0 / 3)), Math.max(1, Math.floor(h / s0 / 3))));
        comp.uniforms.aspect.value = w / h; comp.uniforms.px.value.set(1 / main.width, 1 / main.height);
      },
      render(scene, camera, state) {
        if (LY.Mat && LY.Mat.origine) LY.Mat.origine(camera.position.x, camera.position.z);
        renderer.setRenderTarget(main); renderer.render(scene, camera);
        LY.frameTris = renderer.info.render.triangles + (LY.trisMiroir || 0); LY.frameNo = (LY.frameNo || 0) + 1; LY.frameCalls = renderer.info.render.calls; // mesure scène seule (hors passes post)
        bright.uniforms.t.value = main.texture; bright.uniforms.thr.value = state.night > 0.5 ? 0.55 : 0.8;
        pass(bright, lv[0][0]);
        for (let i = 0; i < 2; i++) {
          const [a, b] = lv[i];
          if (i === 1) { blur.uniforms.t.value = lv[0][0].texture; blur.uniforms.d.value.set(0, 0); pass(blur, a); }
          blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(1 / a.width, 0); pass(blur, b);
          blur.uniforms.t.value = b.texture; blur.uniforms.d.value.set(0, 1 / a.height); pass(blur, a);
        }
        const u = comp.uniforms;
        u.b0.value = lv[0][0].texture; u.b1.value = lv[1][0].texture;
        u.night.value = state.night; u.wet.value = state.wet; u.flash.value = state.flash || 0; u.gold.value = state.gold || 0; u.lens.value = state.lens || 0; u.time.value = (u.time.value + 0.61) % 100;
        u.bloom.value = (0.36 + 0.3 * state.night) * (1 - 0.55 * (LY.altHi || 0));
        pass(comp, null);
      },
      dispose() {
        main.dispose(); lv.forEach(p => p.forEach(r => r.dispose()));
        [bright, blur, comp].forEach(m => m.dispose()); quad.geometry.dispose();
      }
    };
    return P;
  };
})();
