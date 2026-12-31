import * as THREE from 'three'
import { CHARACTER_PRESETS, HeadgearType, type CharacterPreset } from '../models/character-preset'

export interface CharacterRig {
    root: THREE.Group
    bodyGroup: THREE.Group
    headGroup: THREE.Group
    leftArm: THREE.Group
    rightArm: THREE.Group
    tears: THREE.Group
    materials: THREE.MeshStandardMaterial[]
}

function makeMat(color: string, roughness: number = 0.65): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness,
        metalness: 0.05,
    })
}

export function createCharacterRig(characterId: number): CharacterRig {
    const preset: CharacterPreset =
        CHARACTER_PRESETS[characterId % CHARACTER_PRESETS.length] ?? CHARACTER_PRESETS[0]!

    const root = new THREE.Group()
    const bodyGroup = new THREE.Group()
    root.add(bodyGroup)

    const materials: THREE.MeshStandardMaterial[] = []
    const track = (mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
        materials.push(mat)
        return mat
    }

    const skinMat = track(makeMat(preset.skinColor, 0.55))
    const hoodMat = track(makeMat(preset.hoodColor, 0.6))
    const shirtMat = track(makeMat(preset.shirtColor, 0.65))
    const pantsMat = track(makeMat(preset.pantsColor, 0.7))
    const shoeMat = track(makeMat(preset.shoeColor, 0.5))
    const backpackMat = track(makeMat(preset.backpackColor, 0.7))
    const accentMat = track(makeMat(preset.accentColor, 0.55))
    const darkMat = track(makeMat('#1f2937', 0.4))
    const blushMat = track(makeMat('#fca5a5', 0.7))

    // Legs & chunky shoes
    for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 8, 12), pantsMat)
        leg.position.set(side * 0.16, 0.28, 0)
        leg.castShadow = true
        bodyGroup.add(leg)

        const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), shoeMat)
        shoe.scale.set(0.95, 0.62, 1.35)
        shoe.position.set(side * 0.16, 0.09, 0.04)
        shoe.castShadow = true
        bodyGroup.add(shoe)
    }

    // Rounded torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.34, 10, 16), shirtMat)
    torso.position.set(0, 0.74, 0)
    torso.castShadow = true
    bodyGroup.add(torso)

    // Backpack (iconic in reference image, looks great from behind in cinema seats)
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.28), backpackMat)
    backpack.position.set(0, 0.78, -0.34)
    backpack.castShadow = true
    bodyGroup.add(backpack)

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.08), accentMat)
    pocket.position.set(0, 0.66, -0.49)
    bodyGroup.add(pocket)

    for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.48, 0.36), darkMat)
        strap.position.set(side * 0.22, 0.8, -0.1)
        bodyGroup.add(strap)
    }

    // Arms (pivoted at shoulders for jumping/waving animations)
    const leftArm = new THREE.Group()
    leftArm.position.set(-0.37, 0.92, 0)
    const leftArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 8, 12), shirtMat)
    leftArmMesh.position.set(0, -0.18, 0)
    leftArmMesh.rotation.z = -0.18
    leftArm.add(leftArmMesh)
    const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), skinMat)
    leftHand.position.set(-0.04, -0.38, 0)
    leftArm.add(leftHand)
    bodyGroup.add(leftArm)

    const rightArm = new THREE.Group()
    rightArm.position.set(0.37, 0.92, 0)
    const rightArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 8, 12), shirtMat)
    rightArmMesh.position.set(0, -0.18, 0)
    rightArmMesh.rotation.z = 0.18
    rightArm.add(rightArmMesh)
    const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), skinMat)
    rightHand.position.set(0.04, -0.38, 0)
    rightArm.add(rightHand)
    bodyGroup.add(rightArm)

    // Head group (pivoted at neck for nodding / bowing when crying)
    const headGroup = new THREE.Group()
    headGroup.position.set(0, 1.32, 0)
    bodyGroup.add(headGroup)

    // Outer hood / head shell
    const headShell = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 18), hoodMat)
    headShell.scale.set(1.04, 1.0, 0.98)
    headShell.castShadow = true
    headGroup.add(headShell)

    // Inner face inset (for hooded human characters)
    if (!preset.isAnimalFace) {
        const face = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), skinMat)
        face.scale.set(0.95, 0.88, 0.55)
        face.position.set(0, -0.01, 0.22)
        headGroup.add(face)
    }

    // Cute dot eyes
    const eyeZ = preset.isAnimalFace ? 0.35 : 0.38
    for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), darkMat)
        eye.position.set(side * 0.12, 0.03, eyeZ)
        headGroup.add(eye)

        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), blushMat)
        cheek.scale.set(1.2, 0.7, 0.5)
        cheek.position.set(side * 0.2, -0.05, eyeZ - 0.03)
        headGroup.add(cheek)
    }

    // Smile or cute nose
    if (preset.isAnimalFace) {
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), darkMat)
        nose.scale.set(1.2, 0.85, 0.8)
        nose.position.set(0, -0.02, eyeZ + 0.02)
        headGroup.add(nose)
    } else {
        const smile = new THREE.Mesh(
            new THREE.TorusGeometry(0.055, 0.014, 8, 16, Math.PI),
            darkMat,
        )
        smile.rotation.z = Math.PI
        smile.position.set(0, -0.04, eyeZ)
        headGroup.add(smile)
    }

    // Headgear details
    addHeadgear(headGroup, preset.headgear, hoodMat, accentMat, darkMat)

    // Hidden tear drops (shown during game-over crying animation)
    const tears = new THREE.Group()
    tears.visible = false
    const tearMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.4,
        roughness: 0.2,
    })
    for (const side of [-1, 1]) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), tearMat)
        drop.scale.set(0.75, 1.4, 0.75)
        drop.position.set(side * 0.13, -0.06, eyeZ + 0.03)
        tears.add(drop)
    }
    headGroup.add(tears)

    return {
        root,
        bodyGroup,
        headGroup,
        leftArm,
        rightArm,
        tears,
        materials,
    }
}

function addHeadgear(
    headGroup: THREE.Group,
    headgear: HeadgearType,
    hoodMat: THREE.MeshStandardMaterial,
    accentMat: THREE.MeshStandardMaterial,
    darkMat: THREE.MeshStandardMaterial,
): void {
    switch (headgear) {
        case HeadgearType.BUNNY_HOOD: {
            for (const side of [-1, 1]) {
                const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 8, 12), hoodMat)
                ear.position.set(side * 0.18, 0.44, 0)
                ear.rotation.z = -side * 0.12
                headGroup.add(ear)
            }
            break
        }
        case HeadgearType.BEAR_HOOD: {
            for (const side of [-1, 1]) {
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), hoodMat)
                ear.position.set(side * 0.26, 0.34, 0)
                headGroup.add(ear)
            }
            break
        }
        case HeadgearType.PANDA_HOOD: {
            for (const side of [-1, 1]) {
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), darkMat)
                ear.position.set(side * 0.26, 0.34, 0)
                headGroup.add(ear)

                const eyePatch = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), darkMat)
                eyePatch.scale.set(1.1, 1.3, 0.3)
                eyePatch.position.set(side * 0.12, 0.03, 0.34)
                headGroup.add(eyePatch)
            }
            break
        }
        case HeadgearType.CAT_EARS: {
            for (const side of [-1, 1]) {
                const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 12), hoodMat)
                ear.position.set(side * 0.22, 0.37, 0)
                ear.rotation.z = -side * 0.24
                headGroup.add(ear)
            }
            break
        }
        case HeadgearType.FROG_HAT: {
            for (const side of [-1, 1]) {
                const bump = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), hoodMat)
                bump.position.set(side * 0.19, 0.35, 0.08)
                headGroup.add(bump)

                const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), darkMat)
                pupil.position.set(side * 0.19, 0.37, 0.17)
                headGroup.add(pupil)
            }
            break
        }
        case HeadgearType.BEANIE: {
            const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), accentMat)
            pom.position.set(0, 0.44, 0)
            headGroup.add(pom)
            break
        }
        case HeadgearType.CROWN_HOOD: {
            const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.16, 6), accentMat)
            crown.position.set(0, 0.43, 0)
            headGroup.add(crown)
            break
        }
        case HeadgearType.EXPLORER_CAP: {
            const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.26), accentMat)
            visor.position.set(0, 0.2, 0.28)
            headGroup.add(visor)
            break
        }
        case HeadgearType.YELLOW_HOOD:
        case HeadgearType.ROUND_HOOD: {
            const brim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 10, 24), accentMat)
            brim.position.set(0, 0, 0.2)
            headGroup.add(brim)
            break
        }
    }
}
