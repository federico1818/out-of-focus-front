import * as T from 'three'
import { Studio, mascot, dispose, ball } from './studio'
import type { Room } from './Room'
import { Phase } from '../models/phase'

export function position(i: number, count: number) {
    const rows = count > 10 ? 2 : 1
    const cols = Math.max(7, rows === 1 ? count : 10)
    const col =
        i < cols
            ? Math.floor((cols - Math.min(count, cols)) / 2) + i
            : i - cols + Math.floor((20 - count) / 2)
    return { x: ((col + 0.5) * 100) / cols, y: rows === 1 ? 88 : i < cols ? 81 : 95, cols, rows }
}
export class Cinema extends Studio {
    private screen = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ color: 0x19152a }))
    private drapes: T.Mesh[] = []
    private chairs = new T.Group()
    private cast = new Map<string, T.Group>()
    private flying: {
        obj: T.Group
        start: number
        from: T.Vector3
        to: T.Vector3
        rain: boolean
    }[] = []
    private last = ''
    private open = 0
    private serial = 0
    private celebration = ''
    private time = 0
    private height = 70
    constructor(
        canvas: HTMLCanvasElement,
        private state: () => Room | null,
    ) {
        super(canvas)
        this.scene.add(this.screen, this.chairs)
        this.scene.background = new T.Color(0x100818)
        for (const s of [-1, 1]) {
            const geo = new T.PlaneGeometry(1, 1, 240, 10)
            const points = geo.getAttribute('position')
            for (let i = 0; i < points.count; i++) {
                const x = points.getX(i)
                points.setZ(i, 1.24 * Math.cos(82 * x) + 0.32 * Math.sin(164 * x))
                points.setY(i, points.getY(i) + 0.006 * Math.sin(82 * x))
            }
            geo.computeVertexNormals()
            const cloth = new T.Mesh(
                geo,
                new T.MeshStandardMaterial({ color: 0xa30c27, roughness: 0.75 }),
            )
            this.drapes.push(cloth)
            this.scene.add(cloth)
        }
        this.loop((time) => this.animate(time))
    }
    picture(data: ArrayBuffer) {
        const n = ++this.serial
        const url = URL.createObjectURL(new Blob([data], { type: 'image/jpeg' }))
        new T.TextureLoader().load(
            url,
            (map) => {
                URL.revokeObjectURL(url)
                if (this.serial !== n) {
                    map.dispose()
                    return
                }
                map.colorSpace = T.SRGBColorSpace
                this.screen.material.map?.dispose()
                this.screen.material.map = map
                this.screen.material.color.set(0xffffff)
                this.screen.material.needsUpdate = true
            },
            undefined,
            () => URL.revokeObjectURL(url),
        )
    }
    pop(from: string, target: string) {
        const a = this.cast.get(from),
            b = this.cast.get(target)
        if (!a || !b) return
        for (let i = 0; i < 9; i++) this.kernel(a.position, b.position, false)
    }
    private kernel(a: T.Vector3, b: T.Vector3, rain: boolean) {
        const obj = new T.Group()
        for (let i = 0; i < 3; i++)
            ball(
                obj,
                i ? '#fff4bc' : '#ffbc3e',
                Math.cos(i * 2) * 0.43,
                Math.sin(i * 2) * 0.45,
                0,
                1.19,
            )
        this.scene.add(obj)
        obj.visible = false
        this.flying.push({
            obj,
            from: a.clone(),
            to: b.clone(),
            start: this.time + Math.random() * (rain ? 2 : 0.32),
            rain,
        })
    }
    private seat(r: Room) {
        const count = r.players.length
        const { cols, rows } = position(0, count)
        this.height = rows === 1 ? 69 : 62
        dispose(this.chairs)
        this.chairs = new T.Group()
        this.scene.add(this.chairs)
        this.cast.clear()
        const size = Math.min(this.width / cols, rows === 1 ? 20 : 12)
        for (let i = 0; i < cols * rows; i++) {
            const x = (((i % cols) + 0.5) / cols - 0.5) * this.width
            const y = rows === 1 ? -38 : i < cols ? -31 : -45
            const z = i < cols ? 12 : 38
            ball(this.chairs, '#700d23', x, y - 6, z, size * 0.96, 15, 5, true)
            ball(this.chairs, '#ad1d36', x, y - 7, z + 5, size * 0.91, 12, 3, true)
            ball(this.chairs, '#4e081c', x, y - 8, z + 6, size * 0.84, 11, 2, true)
        }
        r.players.forEach((p, i) => {
            const { x, y } = position(i, count)
            const m = mascot(p.avatar)
            m.position.set((x / 100 - 0.5) * this.width, 50 - y, i < cols ? 14 : 40)
            m.scale.setScalar(size * 0.31)
            m.rotation.y = Math.PI
            this.chairs.add(m)
            this.cast.set(p.id, m)
        })
    }
    private animate(time: number) {
        const r = this.state()
        if (!r) return
        this.time = time
        const key = this.width + r.players.map((p) => p.id).join()
        if (this.last !== key) {
            this.seat(r)
            this.last = key
        }
        const final = r.phase === Phase.Finished
        const closed = !r.active || final
        if (r.phase === Phase.Loading && this.screen.material.map) {
            this.serial++
            this.screen.material.map.dispose()
            this.screen.material.map = null
            this.screen.material.color.set(0x19152a)
            this.screen.material.needsUpdate = true
        }
        this.open = T.MathUtils.lerp(this.open, closed ? 0 : 1, 0.085)
        const tex = this.screen.material.map?.image as HTMLImageElement | undefined
        const ratio = tex ? tex.width / tex.height : 1.78
        const h = Math.min(this.height, (this.width * 0.92) / ratio)
        this.screen.scale.set(h * ratio, h, 1)
        this.screen.position.y = 48 - this.height / 2
        this.drapes.forEach((d, i) => {
            const w = this.width * (0.505 - 0.469 * this.open)
            d.scale.set(w, 96, 1)
            d.position.set(((i ? 1 : -1) * (this.width - w)) / 2, 3, 4)
        })
        const best = Math.max(...r.players.map((p) => p.points))
        const win = final ? r.players.find((p) => p.points === best)?.id : r.winner
        if (win && this.celebration !== r.version + '-' + win + (final ? 'end' : '')) {
            this.celebration = r.version + '-' + win + (final ? 'end' : '')
            for (let i = 0; i < 64; i++) {
                const x = (Math.random() - 0.5) * this.width
                this.kernel(new T.Vector3(x, 57, 80), new T.Vector3(x + 10, -55, 80), true)
            }
        }
        r.players.forEach((p, i) => {
            const m = this.cast.get(p.id)!
            const winner = final ? p.points === best : win === p.id
            const sad = final && !winner
            m.rotation.y = T.MathUtils.lerp(m.rotation.y, winner || sad ? 0 : Math.PI, 0.1)
            const head = m.children[0]!
            const smile = head.children[head.children.length - 1]!
            smile.rotation.z = sad ? 0.35 : 3.49
            smile.position.y = sad ? -0.34 : -0.16
            head.rotation.x = sad ? 0.65 + 0.07 * Math.sin(9 * time) : 0
            m.position.y =
                50 -
                position(i, r.players.length).y +
                (winner ? Math.abs(Math.sin(5 * time)) * 8 : Math.sin(time * 2 + i) * 0.26)
            const shade = r.active && p.id !== r.active && !winner ? 0.48 : 1
            if (m.userData['shade'] !== shade) {
                m.userData['shade'] = shade
                m.traverse((o) => {
                    if (o instanceof T.Mesh) {
                        o.userData['base'] ??= o.material.color.clone()
                        o.material.color.copy(o.userData['base']).multiplyScalar(shade)
                    }
                })
            }
        })
        if (final && win && time > (this.scene.userData['next'] ?? 0)) {
            const others = r.players.filter((p) => p.points < best)
            if (others.length) this.pop(win, others[Math.floor(Math.random() * others.length)]!.id)
            this.scene.userData['next'] = time + 1.2
        }
        this.flying = this.flying.filter((k) => {
            const t = (time - k.start) / (k.rain ? 2 : 0.85)
            if (t >= 1) {
                dispose(k.obj)
                return false
            }
            if (t >= 0) {
                k.obj.visible = true
                k.obj.position.lerpVectors(k.from, k.to, k.rain ? t * t : t)
                k.obj.position.z = 80
                if (!k.rain) k.obj.position.y += 100 * t * (1 - t)
                k.obj.rotation.set(t * 10, t * 7, t * 6)
            }
            return true
        })
    }
    override destroy() {
        this.serial++
        this.screen.material.map?.dispose()
        super.destroy()
    }
}
