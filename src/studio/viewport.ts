import * as T from 'three/webgpu';

/** One renderer per open preview. Limit phone resolution and compile the entire cast before playback. */
export async function viewport(canvas: HTMLCanvasElement, group: T.Group) {
  const renderer = new T.WebGPURenderer({
    canvas,
    antialias: true,
    forceWebGL: new URLSearchParams(location.search).has('webgl'),
  });
  await renderer.init();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1.7, 0.05, 70);
  const rim = new T.DirectionalLight(0xffeab9, 1.45),
    key = new T.DirectionalLight(0xffeee3, 1.9);
  key.position.set(4, 6, 5);
  rim.position.set(-4, 3, -2);
  scene.background = new T.Color(0x1b3039);
  scene.add(group, rim, key, new T.HemisphereLight(0xffeeee, 0xb594a4, 1.65));
  const size = () => {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  size();
  const observer = new ResizeObserver(size);
  observer.observe(canvas);
  camera.position.set(0, 1.2, 2.5);
  camera.lookAt(0, 1, 0);
  const hidden: T.Object3D[] = [];
  group.traverse((node) => {
    if (!node.visible) {
      hidden.push(node);
      node.visible = true;
    }
  });
  try {
    await renderer.compileAsync(scene, camera);
  } finally {
    for (const node of hidden) node.visible = false;
  }
  canvas.dataset.backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend
    ? 'WebGPU'
    : 'WebGL 2';
  return {
    camera,
    render: () => renderer.render(scene, camera),
    dispose: () => {
      observer.disconnect();
      renderer.dispose();
    },
  };
}
