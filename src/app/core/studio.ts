import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const colors = [
    '#ffbf22',
    '#66daca',
    '#ff7764',
    '#86bbff',
    '#c6a1ff',
    '#ff91bd',
    '#7eda65',
    '#ffefb7',
    '#ee8a43',
    '#64c2dd',
    '#b1df79',
    '#ff6594',
    '#baa3ef',
    '#faac79',
    '#5eddb2',
    '#edcb31',
    '#e589bb',
    '#b5dbff',
    '#85ab69',
    '#fc886d',
]
export function ball(
    parent: T.Object3D,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    box = false,
) {
    const mesh = new T.Mesh(
        box ? new RoundedBoxGeometry(1, 1, 1, 3, 0.22) : new T.SphereGeometry(0.5, 20, 15),
        new T.MeshStandardMaterial({ color, roughness: 0.68 }),
    )
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
}
export function mascot(id: number) {
    const group = new T.Group()
    const head = new T.Group()
    group.add(head)
    head.position.y = 0.56
    const c = colors[id]!
    const skin = ['#ffcd94', '#a3644a', '#f8a878', '#ffe4bb'][Math.floor(id / 5)]!
    const dark = '#32193b'
    ball(group, c, 0, -0.57, 0, 1.4, 1.48, 1.1, true)
    ball(group, dark, 0, -1.15, 0, 1.32, 0.45, 0.94, true)
    ball(group, '#bd623a', 0, -0.44, -0.61, 1.36, 1.29, 0.67, true)
    ball(group, '#ed9c51', 0, -0.58, -0.93, 1.06, 0.62, 0.18, true)
    ball(group, '#fff5b1', 0, -0.38, -1.02, 0.18, 0.18, 0.06)
    ball(head, c, 0, 0, 0, 2.22, 1.99, 1.88, true)
    ball(head, skin, 0, -0.09, 0.795, 1.95, 1.57, 0.61)
    for (const s of [-1, 1]) {
        const ear = id % 5
        if (ear === 2) {
            const cone = new T.Mesh(
                new T.ConeGeometry(0.4, 0.87, 24),
                new T.MeshStandardMaterial({ color: c }),
            )
            cone.position.set(s * 0.72, 1.14, 0)
            cone.rotation.z = -s * 0.29
            head.add(cone)
        } else if (ear === 4) {
            ball(head, c, s * 1.09, 0.33, 0, 0.47, 1.48, 0.86).rotation.z = s * 0.28
        } else {
            const tall = ear === 0
            ball(head, c, s * 0.69, 1, 0, tall ? 0.45 : 0.72, tall ? 1.36 : 0.78, 0.52).rotation.z =
                -s * 0.22
            ball(head, '#ff9496', s * 0.72, 1.12, 0.2, 0.32, tall ? 0.84 : 0.37, 0.12).rotation.z =
                -s * 0.22
        }
        ball(head, dark, s * 0.4, -0.04, 1.081, 0.137, 0.22, 0.091)
        ball(head, 'white', s * 0.4 - 0.016, 0.006, 1.12, 0.045)
        ball(head, '#ff8077', s * 0.62, -0.23, 1.014, 0.235, 0.13, 0.066)
        ball(group, c, s * 0.804, -0.56, 0, 0.43, 1.05, 0.56).rotation.z = s * 0.24
        ball(group, skin, s * 0.93, -1.04, 0, 0.37, 0.42, 0.41)
        ball(group, dark, s * 0.39, -1.53, 0, 0.41, 0.64, 0.47)
        ball(group, '#fffbef', s * 0.39, -1.84, 0.1, 0.59, 0.4, 0.85, true)
        ball(group, '#99422e', s * 0.53, -0.498, 0.482, 0.19, 1.03, 0.22, true)
    }
    if (id % 5 === 3) ball(head, '#fff3d2', 0, 1.05, 0, 0.54)
    if (id >= 10) {
        for (const s of [-1, 1]) {
            const glasses = new T.Mesh(
                new T.TorusGeometry(0.273, 0.031, 8, 32),
                new T.MeshStandardMaterial({ color: dark }),
            )
            glasses.position.set(s * 0.388, -0.04, 1.119)
            head.add(glasses)
        }
        ball(head, dark, 0, -0.04, 1.12, 0.27, 0.05, 0.05)
    }
    const smile = new T.Mesh(
        new T.TorusGeometry(0.14, 0.025, 8, 22, 2.45),
        new T.MeshBasicMaterial({ color: dark }),
    )
    smile.position.set(0, -0.16, 1.111)
    smile.rotation.z = 3.49
    head.add(smile)
    ball(group, '#fff6d3', 0, -0.34, 0.56, 0.72, 0.16, 0.14)
    return group
}
export function dispose(obj: T.Object3D) {
    obj.traverse((m) => {
        if (m instanceof T.Mesh) {
            m.geometry.dispose()
            m.material.dispose()
        }
    })
    obj.removeFromParent()
}
export class Studio {
    readonly scene = new T.Scene()
    readonly camera = new T.OrthographicCamera(-50, 50, 50, -50, 0.1, 500)
    readonly renderer: T.WebGLRenderer
    width = 100
    constructor(readonly canvas: HTMLCanvasElement) {
        this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
        this.camera.position.z = 150
        const light = new T.DirectionalLight(0xffeed9, 2.25)
        light.position.set(-4, 8, 6)
        const rim = new T.DirectionalLight(0xffce84, 2.8)
        rim.position.set(1, 3, -4)
        this.scene.add(new T.HemisphereLight(0xfffaff, 0xffb7de, 1.64), light, rim)
        this.resize()
    }
    resize() {
        const w = this.canvas.clientWidth,
            h = this.canvas.clientHeight
        this.width = (100 * w) / h
        this.camera.left = -this.width / 2
        this.camera.right = this.width / 2
        this.camera.updateProjectionMatrix()
        this.renderer.setSize(w, h, false)
    }
    loop(frame: (time: number) => void) {
        this.renderer.setAnimationLoop((ms) => {
            frame(ms / 1000)
            this.renderer.render(this.scene, this.camera)
        })
    }
    destroy() {
        this.renderer.setAnimationLoop(null)
        dispose(this.scene)
        this.renderer.dispose()
    }
}
