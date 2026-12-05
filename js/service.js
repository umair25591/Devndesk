import Spheres2Background from 'https://cdn.jsdelivr.net/npm/threejs-components@0.0.8/build/backgrounds/spheres2.cdn.min.js'

const bg = Spheres2Background(document.getElementById('webgl-canvas'), {
  count: 200,
  colors: [0x000000, 0x000000, 0xd8ff36],
  minSize: 0.5,
  maxSize: 1
})

// click on the hero to pause / resume the spheres (clicks elsewhere on the page are ignored)
document.getElementById('app').addEventListener('click', () => bg.togglePause())