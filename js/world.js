import * as THREE from 'three';
import { CONFIG } from './config.js';
import { TextureGenerator } from './textures.js';

export class World {
    constructor(scene) {
        this.scene = scene;
        this.colliders = [];
        this.buildings = [];
        this.doors = [];
        this.elevators = [];
        this.floorSlabs = [];
        this.palmTrees = [];
        this.oceanMesh = null;
        this.oceanBasePositions = null;

        this.brushedSteel = TextureGenerator.createBrushedMetalTextures('#94a3b8', '#e2e8f0');
        this.darkSteel = TextureGenerator.createBrushedMetalTextures('#334155', '#64748b');
        this.diamondPlate = TextureGenerator.createDiamondPlateTextures();

        this.setupEnvironment();
        this.buildTerrain();
        this.buildPerimeterFenceAndGates();
        this.buildCity();
        this.buildBeachProps();
    }

    setupEnvironment() {
        this.scene.background = new THREE.Color(0xf48fb1);
        this.scene.fog = new THREE.FogExp2(0xd87093, 0.002);

        const skyGeo = new THREE.SphereGeometry(1400, 40, 24);
        const skyCanvas = document.createElement('canvas');
        skyCanvas.width = 32;
        skyCanvas.height = 256;
        const sCtx = skyCanvas.getContext('2d');
        const grad = sCtx.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0.0, '#130f40');
        grad.addColorStop(0.32, '#533483');
        grad.addColorStop(0.50, '#ff6b8b');
        grad.addColorStop(0.58, '#ffc371');
        sCtx.fillStyle = grad;
        sCtx.fillRect(0, 0, 32, 256);

        const skyTex = new THREE.CanvasTexture(skyCanvas);
        skyTex.colorSpace = THREE.SRGBColorSpace;
        const skyDome = new THREE.Mesh(
            skyGeo,
            new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
        );
        this.scene.add(skyDome);

        const hemiLight = new THREE.HemisphereLight(0xffd6e0, 0x2a2438, 1.3);
        this.scene.add(hemiLight);

        const sunLight = new THREE.DirectionalLight(0xffbe55, 2.35);
        sunLight.position.set(175, 130, -145);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 2048;
        sunLight.shadow.mapSize.height = 2048;
        sunLight.shadow.bias = -0.0004;
        const d = 240;
        sunLight.shadow.camera.left = -d;
        sunLight.shadow.camera.right = d;
        sunLight.shadow.camera.top = d;
        sunLight.shadow.camera.bottom = -d;
        this.scene.add(sunLight);
    }

    buildTerrain() {
        const size = CONFIG.WORLD.SIZE;
        const outerSize = CONFIG.WORLD.OUTER_TERRAIN_SIZE;
        const asphalt = TextureGenerator.createAsphaltTextures();

        const outerGeo = new THREE.PlaneGeometry(outerSize, outerSize, 64, 64);
        const oPos = outerGeo.attributes.position;
        for (let i = 0; i < oPos.count; i++) {
            const vx = oPos.getX(i);
            const vy = oPos.getY(i);
            const worldZ = -vy;
            const distFromCity = Math.max(Math.abs(vx) - size / 2, Math.abs(worldZ) - size / 2);

            if (distFromCity > 0) {
                const hillFactor = Math.min(1, distFromCity / 180);
                const elevation =
                    (Math.sin(vx * 0.012) * Math.cos(worldZ * 0.012) * 14 +
                     Math.sin(vx * 0.004 + worldZ * 0.005) * 28) *
                    hillFactor *
                    hillFactor;
                oPos.setZ(i, Math.max(-0.6, elevation));
            }
        }
        outerGeo.computeVertexNormals();

        const outerTerrain = new THREE.Mesh(
            outerGeo,
            new THREE.MeshStandardMaterial({
                color: 0x3f623c,
                roughness: 0.95,
                metalness: 0.02
            })
        );
        outerTerrain.rotation.x = -Math.PI / 2;
        outerTerrain.position.y = -0.05;
        outerTerrain.receiveShadow = true;
        this.scene.add(outerTerrain);

        const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(size, size),
            new THREE.MeshStandardMaterial({
                map: asphalt.map,
                bumpMap: asphalt.bumpMap,
                bumpScale: 0.04,
                roughness: 0.88,
                metalness: 0.05
            })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        const boardwalk = new THREE.Mesh(
            new THREE.BoxGeometry(11, 0.32, size),
            new THREE.MeshStandardMaterial({ color: 0xe2d4c0, roughness: 0.82 })
        );
        boardwalk.position.set(size / 2 + 5.5, 0.16, 0);
        boardwalk.receiveShadow = true;
        this.scene.add(boardwalk);

        const beachGeo = new THREE.PlaneGeometry(68, size, 12, 12);
        const posAttr = beachGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            posAttr.setZ(i, -((x + 34) / 68) * 0.45);
        }
        beachGeo.computeVertexNormals();

        const beach = new THREE.Mesh(
            beachGeo,
            new THREE.MeshStandardMaterial({ color: 0xf4d8a8, roughness: 0.96 })
        );
        beach.rotation.x = -Math.PI / 2;
        beach.position.set(size / 2 + 44, 0.14, 0);
        beach.receiveShadow = true;
        this.scene.add(beach);

        const oceanGeo = new THREE.PlaneGeometry(1600, outerSize + 800, 48, 48);
        const oceanMat = new THREE.MeshStandardMaterial({
            color: 0x0096c7,
            roughness: 0.12,
            metalness: 0.72
        });
        this.oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
        this.oceanMesh.rotation.x = -Math.PI / 2;
        this.oceanMesh.position.set(size / 2 + 860, -0.22, 0);
        this.oceanBasePositions = Float32Array.from(oceanGeo.attributes.position.array);
        this.scene.add(this.oceanMesh);
    }

    buildPerimeterFenceAndGates() {
        const pHalf = CONFIG.WORLD.PERIMETER_HALF;
        const step = CONFIG.WORLD.BLOCK_SIZE;
        const half = CONFIG.WORLD.SIZE / 2;
        const roadW = CONFIG.WORLD.ROAD_WIDTH;

        const fenceMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            metalness: 0.85,
            roughness: 0.3
        });
        const gateBarMat = new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            metalness: 0.6,
            roughness: 0.35
        });
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });

        const roadLines = [];
        for (let c = -half + step; c <= half - step; c += step) {
            roadLines.push(c);
        }

        const addFenceSpan = (x1, z1, x2, z2, isLockedGate = false) => {
            const dx = x2 - x1;
            const dz = z2 - z1;
            const len = Math.hypot(dx, dz);
            if (len < 0.5) return;

            const angle = Math.atan2(dx, dz);
            const midX = (x1 + x2) / 2;
            const midZ = (z1 + z2) / 2;
            const height = isLockedGate ? 3.2 : 3.8;

            const group = new THREE.Group();

            if (!isLockedGate) {
                const panel = new THREE.Mesh(new THREE.BoxGeometry(0.22, height, len), fenceMat);
                panel.position.y = height / 2;
                panel.castShadow = true;
                group.add(panel);

                const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 10), fenceMat);
                topRail.rotation.x = Math.PI / 2;
                topRail.position.y = height + 0.05;
                group.add(topRail);
            } else {
                for (let h = 0.6; h <= height - 0.3; h += 0.65) {
                    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 10), gateBarMat);
                    bar.rotation.x = Math.PI / 2;
                    bar.position.y = h;
                    group.add(bar);
                }
                const postCount = Math.max(2, Math.floor(len / 2.2));
                for (let i = 0; i <= postCount; i++) {
                    const t = i / postCount;
                    const picket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, height, 8), fenceMat);
                    picket.position.set(0, height / 2, -len / 2 + t * len);
                    group.add(picket);
                }
            }

            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, height + 0.5, 10), fenceMat);
            post.position.set(0, (height + 0.5) / 2, len / 2);
            group.add(post);

            const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), beaconMat);
            beacon.position.set(0, height + 0.55, len / 2);
            group.add(beacon);

            group.position.set(midX, 0, midZ);
            group.rotation.y = angle;
            this.scene.add(group);

            const pad = 0.45;
            this.colliders.push({
                minX: Math.min(x1, x2) - pad,
                maxX: Math.max(x1, x2) + pad,
                minZ: Math.min(z1, z2) - pad,
                maxZ: Math.max(z1, z2) + pad,
                height: height + 1,
                minFloorY: 0,
                maxFloorY: 999
            });
        };

        const buildLineWithGates = (axis, fixedVal, start, end) => {
            const gates = roadLines
                .filter(r => r > start + 2 && r < end - 2)
                .map(r => ({ min: r - roadW / 2, max: r + roadW / 2 }))
                .sort((a, b) => a.min - b.min);

            let cursor = start;
            for (const g of gates) {
                if (g.min > cursor) {
                    if (axis === 'x') addFenceSpan(cursor, fixedVal, g.min, fixedVal, false);
                    else addFenceSpan(fixedVal, cursor, fixedVal, g.min, false);
                }
                if (axis === 'x') addFenceSpan(g.min, fixedVal, g.max, fixedVal, true);
                else addFenceSpan(fixedVal, g.min, fixedVal, g.max, true);
                cursor = g.max;
            }

            if (cursor < end) {
                if (axis === 'x') addFenceSpan(cursor, fixedVal, end, fixedVal, false);
                else addFenceSpan(fixedVal, cursor, fixedVal, end, false);
            }
        };

        buildLineWithGates('z', -pHalf, -pHalf, pHalf);
        buildLineWithGates('x', -pHalf, -pHalf, pHalf);
        buildLineWithGates('x', pHalf, -pHalf, pHalf);
    }

    getDistrictForBlock(x, z, blockIndex) {
        if (x < -45) {
            return blockIndex % 2 === 0 ? 'house' : 'residential';
        }
        if (x > 45 && Math.abs(z) < 105) {
            return 'skyscraper';
        }
        return 'commercial';
    }

    createRoundedSidewalkGeometry(width, depth, radius, height) {
        const shape = new THREE.Shape();
        const hw = width / 2;
        const hd = depth / 2;
        const r = Math.min(radius, hw, hd);

        shape.moveTo(-hw + r, -hd);
        shape.lineTo(hw - r, -hd);
        shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
        shape.lineTo(hw, hd - r);
        shape.quadraticCurveTo(hw, hd, hw - r, hd);
        shape.lineTo(-hw + r, hd);
        shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
        shape.lineTo(-hw, -hd + r);
        shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

        const geo = new THREE.ExtrudeGeometry(shape, {
            depth: height,
            bevelEnabled: true,
            bevelSegments: 2,
            steps: 1,
            bevelSize: 0.12,
            bevelThickness: 0.06
        });
        geo.rotateX(Math.PI / 2);
        return geo;
    }

    createBeveledCounter(width, depth, height, topColor = 0x1e293b, bodyColor = 0x6d4324) {
        const group = new THREE.Group();
        const shape = new THREE.Shape();
        const hw = width / 2;
        const hd = depth / 2;
        const r = 0.22;

        shape.moveTo(-hw + r, -hd);
        shape.lineTo(hw - r, -hd);
        shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
        shape.lineTo(hw, hd - r);
        shape.quadraticCurveTo(hw, hd, hw - r, hd);
        shape.lineTo(-hw + r, hd);
        shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
        shape.lineTo(-hw, -hd + r);
        shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

        const bodyGeo = new THREE.ExtrudeGeometry(shape, {
            depth: height - 0.12,
            bevelEnabled: true,
            bevelSegments: 2,
            steps: 1,
            bevelSize: 0.04,
            bevelThickness: 0.04
        });
        bodyGeo.rotateX(Math.PI / 2);

        const body = new THREE.Mesh(
            bodyGeo,
            new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.62, metalness: 0.1 })
        );
        body.position.y = height - 0.12;
        body.castShadow = true;
        body.receiveShadow = true;

        const top = new THREE.Mesh(
            new THREE.CylinderGeometry(Math.min(hw, hd) * 0.95, Math.min(hw, hd) * 0.95, 0.12, 20),
            new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.25, metalness: 0.35 })
        );
        top.scale.set(width / (Math.min(hw, hd) * 1.9), 1, depth / (Math.min(hw, hd) * 1.9));
        top.position.y = height + 0.02;

        group.add(body, top);
        return group;
    }

    addSolidWallCollider(minX, maxX, minZ, maxZ, floorBottomY, floorCeilingY) {
        this.colliders.push({
            minX,
            maxX,
            minZ,
            maxZ,
            minFloorY: floorBottomY - 0.6,
            maxFloorY: floorCeilingY + 0.8,
            isDoor: false
        });
    }

    buildSkyscraperElevator(buildingGroup, shaftX, shaftZ, baseY, floorH, numFloors) {
        const cabW = 3.0;
        const cabD = 3.0;
        const cabH = 3.1;
        const wallT = 0.16;

        const steelMat = new THREE.MeshStandardMaterial({
            map: this.brushedSteel.map,
            bumpMap: this.brushedSteel.bumpMap,
            bumpScale: 0.03,
            metalness: 0.85,
            roughness: 0.24
        });

        const frameMat = new THREE.MeshStandardMaterial({
            map: this.darkSteel.map,
            bumpMap: this.darkSteel.bumpMap,
            bumpScale: 0.02,
            metalness: 0.78,
            roughness: 0.32
        });

        const floorPlateMat = new THREE.MeshStandardMaterial({
            map: this.diamondPlate.map,
            bumpMap: this.diamondPlate.bumpMap,
            bumpScale: 0.04,
            metalness: 0.65,
            roughness: 0.42
        });

        const railMat = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.92,
            roughness: 0.15
        });

        const shaftTotalH = numFloors * floorH + 3.2;

        // Shaft enclosure back & side walls
        const shaftBack = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.4, shaftTotalH, wallT), frameMat);
        shaftBack.position.set(shaftX, baseY + shaftTotalH / 2, shaftZ - cabD / 2 - wallT / 2);
        buildingGroup.add(shaftBack);

        const shaftLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, shaftTotalH, cabD + 0.3), frameMat);
        shaftLeft.position.set(shaftX - cabW / 2 - wallT / 2, baseY + shaftTotalH / 2, shaftZ);
        buildingGroup.add(shaftLeft);

        const shaftRight = new THREE.Mesh(new THREE.BoxGeometry(wallT, shaftTotalH, cabD + 0.3), frameMat);
        shaftRight.position.set(shaftX + cabW / 2 + wallT / 2, baseY + shaftTotalH / 2, shaftZ);
        buildingGroup.add(shaftRight);

        // Moving Elevator Cab Group
        const cabGroup = new THREE.Group();
        cabGroup.position.set(shaftX, baseY + 0.2, shaftZ);

        const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.1, 0.16, cabD - 0.1), floorPlateMat);
        cabFloor.position.y = 0.08;
        cabFloor.receiveShadow = true;

        const cabCeiling = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.1, 0.14, cabD - 0.1), frameMat);
        cabCeiling.position.y = cabH;

        const lightPanel = new THREE.Mesh(
            new THREE.PlaneGeometry(cabW * 0.65, cabD * 0.65),
            new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
        );
        lightPanel.rotation.x = Math.PI / 2;
        lightPanel.position.y = cabH - 0.08;

        const cabBack = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.1, cabH, 0.1), steelMat);
        cabBack.position.set(0, cabH / 2, -cabD / 2 + 0.1);

        const cabLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, cabH, cabD - 0.1), steelMat);
        cabLeft.position.set(-cabW / 2 + 0.1, cabH / 2, 0);

        const cabRight = new THREE.Mesh(new THREE.BoxGeometry(0.1, cabH, cabD - 0.1), steelMat);
        cabRight.position.set(cabW / 2 - 0.1, cabH / 2, 0);

        // Chrome handrails inside cab
        const backRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, cabW - 0.5, 10), railMat);
        backRail.rotation.z = Math.PI / 2;
        backRail.position.set(0, 1.0, -cabD / 2 + 0.22);

        const leftRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, cabD - 0.6, 10), railMat);
        leftRail.rotation.x = Math.PI / 2;
        leftRail.position.set(-cabW / 2 + 0.22, 1.0, 0);

        // Interior Illuminated Button Panel
        const panelBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.06), frameMat);
        panelBox.position.set(cabW / 2 - 0.42, 1.35, cabD / 2 - 0.18);
        const panelGlow = new THREE.Mesh(
            new THREE.PlaneGeometry(0.18, 0.58),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        panelGlow.rotation.y = Math.PI;
        panelGlow.position.set(cabW / 2 - 0.42, 1.35, cabD / 2 - 0.22);

        cabGroup.add(
            cabFloor,
            cabCeiling,
            lightPanel,
            cabBack,
            cabLeft,
            cabRight,
            backRail,
            leftRail,
            panelBox,
            panelGlow
        );
        buildingGroup.add(cabGroup);

        // Walkable dynamic floor slab for the cab
        const cabSlab = {
            minX: shaftX - cabW / 2 + 0.1,
            maxX: shaftX + cabW / 2 - 0.1,
            minZ: shaftZ - cabD / 2 + 0.1,
            maxZ: shaftZ + cabD / 2 - 0.1,
            topY: baseY + 0.36
        };
        this.floorSlabs.push(cabSlab);

        // Build floor stops (0 .. numFloors - 1 plus Roof stop = numFloors)
        const stops = [];
        const landingDoors = [];

        for (let s = 0; s <= numFloors; s++) {
            const isRoof = s === numFloors;
            const stopY = isRoof ? baseY + numFloors * floorH + 0.45 : baseY + s * floorH + 0.11;
            const label = isRoof ? 'ROOF' : s === 0 ? 'L' : String(s + 1);

            stops.push({
                index: s,
                label,
                y: stopY
            });

            // Landing door frame + bi-parting doors + call button panel on each floor
            const frameTop = new THREE.Mesh(new THREE.BoxGeometry(cabW + 0.4, 0.32, 0.24), frameMat);
            frameTop.position.set(shaftX, stopY + 2.55, shaftZ + cabD / 2 + 0.05);
            buildingGroup.add(frameTop);

            const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(cabW / 2 - 0.04, 2.4, 0.1), steelMat);
            leftDoor.position.set(shaftX - cabW / 4, stopY + 1.2, shaftZ + cabD / 2 + 0.04);

            const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(cabW / 2 - 0.04, 2.4, 0.1), steelMat);
            rightDoor.position.set(shaftX + cabW / 4, stopY + 1.2, shaftZ + cabD / 2 + 0.04);

            const callBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.08), frameMat);
            callBox.position.set(shaftX + cabW / 2 + 0.35, stopY + 1.25, shaftZ + cabD / 2 + 0.14);

            const callLed = new THREE.Mesh(
                new THREE.SphereGeometry(0.045, 8, 8),
                new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
            );
            callLed.position.set(shaftX + cabW / 2 + 0.35, stopY + 1.32, shaftZ + cabD / 2 + 0.19);

            buildingGroup.add(leftDoor, rightDoor, callBox, callLed);

            const doorCollider = {
                minX: shaftX - cabW / 2,
                maxX: shaftX + cabW / 2,
                minZ: shaftZ + cabD / 2 - 0.15,
                maxZ: shaftZ + cabD / 2 + 0.25,
                minFloorY: stopY - 0.3,
                maxFloorY: stopY + 2.6,
                isDoor: true,
                enabled: s !== 0
            };
            this.colliders.push(doorCollider);

            landingDoors.push({
                stopIndex: s,
                leftDoor,
                rightDoor,
                closedLeftX: shaftX - cabW / 4,
                closedRightX: shaftX + cabW / 4,
                openOffset: cabW * 0.44,
                openProgress: s === 0 ? 1 : 0,
                collider: doorCollider
            });
        }

        const elevator = {
            shaftX,
            shaftZ,
            cabW,
            cabD,
            cabGroup,
            cabSlab,
            stops,
            landingDoors,
            currentStopIndex: 0,
            targetStopIndex: 0,
            currentY: stops[0].y,
            moving: false,
            ridingPlayer: false
        };

        this.elevators.push(elevator);
        return elevator;
    }

    getNearestElevator(pos) {
        let best = null;
        let minDist = 3.4;

        for (const el of this.elevators) {
            const insideCab =
                Math.abs(pos.x - el.shaftX) <= el.cabW * 0.65 &&
                Math.abs(pos.z - el.shaftZ) <= el.cabD * 0.65 &&
                Math.abs((pos.y - CONFIG.PLAYER.EYE_HEIGHT) - el.currentY) < 2.2;

            if (insideCab) {
                return el;
            }

            for (const st of el.stops) {
                const callPos = new THREE.Vector3(el.shaftX, st.y + 1.2, el.shaftZ + el.cabD / 2 + 0.7);
                const d = pos.distanceTo(callPos);
                if (d < minDist) {
                    minDist = d;
                    best = el;
                }
            }
        }
        return best;
    }

    commandElevator(elevator, stopIndex, player) {
        if (!elevator || stopIndex < 0 || stopIndex >= elevator.stops.length) return;

        const targetStop = elevator.stops[stopIndex];
        const playerFeetY = player.feetY;

        // If player called the lift from a landing while cab is on another floor, bring cab immediately or ride if inside
        const insideCab =
            Math.abs(player.position.x - elevator.shaftX) <= elevator.cabW * 0.65 &&
            Math.abs(player.position.z - elevator.shaftZ) <= elevator.cabD * 0.65;

        if (!insideCab) {
            // Summon elevator directly to the player's current floor first if far away, then move to target
            let nearestPlayerStop = 0;
            let bestDiff = Infinity;
            for (const st of elevator.stops) {
                const diff = Math.abs(st.y - playerFeetY);
                if (diff < bestDiff) {
                    bestDiff = diff;
                    nearestPlayerStop = st.index;
                }
            }
            if (elevator.currentStopIndex !== nearestPlayerStop) {
                elevator.currentStopIndex = nearestPlayerStop;
                elevator.currentY = elevator.stops[nearestPlayerStop].y;
                elevator.cabGroup.position.y = elevator.currentY;
                elevator.cabSlab.topY = elevator.currentY + 0.16;
            }
            // Place player smoothly inside the cab so they ride to the chosen floor
            player.position.x = elevator.shaftX;
            player.position.z = elevator.shaftZ;
            player.feetY = elevator.currentY + 0.16;
            player.position.y = player.feetY + CONFIG.PLAYER.EYE_HEIGHT;
        }

        elevator.targetStopIndex = stopIndex;
        elevator.moving = elevator.currentStopIndex !== stopIndex;
        elevator.ridingPlayer = true;
    }

    createHouseStructure(x, z, hW, hD, exteriorMat, interiorTheme, blockIndex) {
        const group = new THREE.Group();
        const baseY = 0.24;
        const wallThick = 0.55;
        const wallH = 3.8;
        const doorWidth = 1.9;
        const doorHeight = 2.6;

        const floorMat = new THREE.MeshStandardMaterial({
            map: interiorTheme.floor.map,
            bumpMap: interiorTheme.floor.bumpMap,
            bumpScale: 0.05,
            roughness: 0.6
        });
        const wallInnerMat = new THREE.MeshStandardMaterial({
            map: interiorTheme.wall.map,
            bumpMap: interiorTheme.wall.bumpMap,
            bumpScale: 0.04,
            roughness: 0.78
        });
        const roofMat = new THREE.MeshStandardMaterial({
            color: blockIndex % 2 === 0 ? 0x7c2d12 : 0x334155,
            roughness: 0.72,
            metalness: 0.15
        });
        const porchMat = new THREE.MeshStandardMaterial({
            color: 0xd6c7b2,
            roughness: 0.8
        });

        const floor = new THREE.Mesh(new THREE.BoxGeometry(hW - wallThick, 0.2, hD - wallThick), floorMat);
        floor.position.set(x, baseY + 0.1, z);
        floor.receiveShadow = true;
        group.add(floor);

        const porchW = hW * 0.75;
        const porchD = 2.4;
        const porch = new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.28, porchD), porchMat);
        porch.position.set(x, baseY + 0.14, z + hD / 2 + porchD / 2 - 0.1);
        porch.receiveShadow = true;
        group.add(porch);

        const rug = new THREE.Mesh(
            new THREE.CylinderGeometry(1.9, 1.9, 0.03, 24),
            new THREE.MeshStandardMaterial({ map: interiorTheme.rug, roughness: 0.9 })
        );
        rug.scale.set(1.25, 1, 0.9);
        rug.position.set(x + 0.8, baseY + 0.215, z + 0.6);
        group.add(rug);

        const table = new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.7, 0.07, 18),
            new THREE.MeshStandardMaterial({ color: 0x3f2310, roughness: 0.5 })
        );
        table.position.set(x + 0.8, baseY + 0.62, z + 0.6);
        group.add(table);

        const backWall = new THREE.Mesh(new THREE.BoxGeometry(hW, wallH, wallThick), exteriorMat);
        backWall.position.set(x, baseY + wallH / 2, z - hD / 2 + wallThick / 2);
        backWall.castShadow = true;
        backWall.receiveShadow = true;
        group.add(backWall);

        const backInner = new THREE.Mesh(new THREE.PlaneGeometry(hW - wallThick * 2, wallH - 0.1), wallInnerMat);
        backInner.position.set(x, baseY + wallH / 2, z - hD / 2 + wallThick + 0.02);
        group.add(backInner);
        this.addSolidWallCollider(x - hW / 2, x + hW / 2, z - hD / 2, z - hD / 2 + wallThick, baseY, baseY + wallH);

        const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, hD - wallThick * 2), exteriorMat);
        leftWall.position.set(x - hW / 2 + wallThick / 2, baseY + wallH / 2, z);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        group.add(leftWall);

        const leftInner = new THREE.Mesh(new THREE.PlaneGeometry(hD - wallThick * 2, wallH - 0.1), wallInnerMat);
        leftInner.rotation.y = Math.PI / 2;
        leftInner.position.set(x - hW / 2 + wallThick + 0.02, baseY + wallH / 2, z);
        group.add(leftInner);
        this.addSolidWallCollider(x - hW / 2, x - hW / 2 + wallThick, z - hD / 2 + wallThick, z + hD / 2 - wallThick, baseY, baseY + wallH);

        const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, hD - wallThick * 2), exteriorMat);
        rightWall.position.set(x + hW / 2 - wallThick / 2, baseY + wallH / 2, z);
        rightWall.castShadow = true;
        rightWall.receiveShadow = true;
        group.add(rightWall);

        const rightInner = new THREE.Mesh(new THREE.PlaneGeometry(hD - wallThick * 2, wallH - 0.1), wallInnerMat);
        rightInner.rotation.y = -Math.PI / 2;
        rightInner.position.set(x + hW / 2 - wallThick - 0.02, baseY + wallH / 2, z);
        group.add(rightInner);
        this.addSolidWallCollider(x + hW / 2 - wallThick, x + hW / 2, z - hD / 2 + wallThick, z + hD / 2 - wallThick, baseY, baseY + wallH);

        const sideW = (hW - wallThick * 2 - doorWidth) / 2;
        const frontL = new THREE.Mesh(new THREE.BoxGeometry(sideW, wallH, wallThick), exteriorMat);
        frontL.position.set(x - doorWidth / 2 - sideW / 2, baseY + wallH / 2, z + hD / 2 - wallThick / 2);
        frontL.castShadow = true;
        group.add(frontL);
        this.addSolidWallCollider(frontL.position.x - sideW / 2, frontL.position.x + sideW / 2, z + hD / 2 - wallThick, z + hD / 2, baseY, baseY + wallH);

        const frontR = new THREE.Mesh(new THREE.BoxGeometry(sideW, wallH, wallThick), exteriorMat);
        frontR.position.set(x + doorWidth / 2 + sideW / 2, baseY + wallH / 2, z + hD / 2 - wallThick / 2);
        frontR.castShadow = true;
        group.add(frontR);
        this.addSolidWallCollider(frontR.position.x - sideW / 2, frontR.position.x + sideW / 2, z + hD / 2 - wallThick, z + hD / 2, baseY, baseY + wallH);

        const lintelH = wallH - doorHeight;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, lintelH, wallThick), exteriorMat);
        lintel.position.set(x, baseY + doorHeight + lintelH / 2, z + hD / 2 - wallThick / 2);
        group.add(lintel);

        const hinge = new THREE.Group();
        hinge.position.set(x - doorWidth / 2, baseY, z + hD / 2 - wallThick / 2);
        const leaf = new THREE.Mesh(
            new THREE.BoxGeometry(doorWidth, doorHeight, 0.14),
            new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55 })
        );
        leaf.position.set(doorWidth / 2, doorHeight / 2, 0);
        leaf.castShadow = true;
        hinge.add(leaf);
        group.add(hinge);

        const doorZ = z + hD / 2 - wallThick / 2;
        const doorCollider = {
            minX: x - doorWidth / 2,
            maxX: x + doorWidth / 2,
            minZ: doorZ - 0.22,
            maxZ: doorZ + 0.22,
            minFloorY: -0.5,
            maxFloorY: 4.0,
            isDoor: true,
            enabled: true
        };
        this.colliders.push(doorCollider);
        this.doors.push({
            hinge,
            collider: doorCollider,
            interactPos: new THREE.Vector3(x, baseY + 1.2, z + hD / 2 + 0.45),
            isOpen: false,
            openAngle: -Math.PI * 0.55,
            currentAngle: 0
        });

        const roofPeakH = 2.4;
        const roofSlopeLen = Math.hypot(hD / 2 + 0.45, roofPeakH);
        const roofAngle = Math.atan2(roofPeakH, hD / 2 + 0.45);

        const slopeFront = new THREE.Mesh(new THREE.BoxGeometry(hW + 0.7, 0.26, roofSlopeLen), roofMat);
        slopeFront.position.set(x, baseY + wallH + roofPeakH / 2 + 0.1, z + (hD / 4 + 0.15));
        slopeFront.rotation.x = -roofAngle;
        slopeFront.castShadow = true;
        slopeFront.receiveShadow = true;

        const slopeBack = new THREE.Mesh(new THREE.BoxGeometry(hW + 0.7, 0.26, roofSlopeLen), roofMat);
        slopeBack.position.set(x, baseY + wallH + roofPeakH / 2 + 0.1, z - (hD / 4 + 0.15));
        slopeBack.rotation.x = roofAngle;
        slopeBack.castShadow = true;
        slopeBack.receiveShadow = true;

        const chimney = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 2.2, 1.1),
            new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 })
        );
        chimney.position.set(x + hW * 0.28, baseY + wallH + roofPeakH + 0.4, z - hD * 0.15);
        chimney.castShadow = true;

        group.add(slopeFront, slopeBack, chimney);
        this.scene.add(group);
        return baseY + wallH;
    }

    createMultiFloorBuilding(x, z, bW, bD, exteriorMat, trimColor, blockIndex, interiorTheme, zone) {
        const buildingGroup = new THREE.Group();
        const baseY = 0.24;
        const wallThick = 0.65;
        const floorH = CONFIG.WORLD.FLOOR_HEIGHT;
        const numFloors = zone === 'skyscraper'
            ? 12 + (blockIndex % 5)
            : zone === 'residential'
                ? 3 + (blockIndex % 2)
                : 2 + (blockIndex % 3);
        const totalInteriorH = floorH * numFloors;
        const doorWidth = 2.2;
        const doorHeight = 3.0;

        const floorMat = new THREE.MeshStandardMaterial({
            map: interiorTheme.floor.map,
            bumpMap: interiorTheme.floor.bumpMap,
            bumpScale: 0.05,
            roughness: 0.58,
            metalness: 0.08
        });

        const wallInnerMat = new THREE.MeshStandardMaterial({
            map: interiorTheme.wall.map,
            bumpMap: interiorTheme.wall.bumpMap,
            bumpScale: 0.04,
            roughness: 0.78,
            metalness: 0.04
        });

        const ceilingMat = new THREE.MeshStandardMaterial({
            map: interiorTheme.ceiling,
            roughness: 0.85
        });

        const stairMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            roughness: 0.55,
            metalness: 0.25
        });
        const railMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            roughness: 0.25,
            metalness: 0.85
        });
        const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

        const stairW = 3.2;
        const stairL = 6.5;
        const stairCenterX = x - bW / 2 + wallThick + stairW / 2 + 0.4;
        const stairCenterZ = z - bD / 2 + wallThick + stairL / 2 + 0.4;

        // Place realistic elevator shaft on every skyscraper
        if (zone === 'skyscraper') {
            const shaftX = x + bW / 2 - wallThick - 2.3;
            const shaftZ = z - bD / 2 + wallThick + 2.3;
            this.buildSkyscraperElevator(buildingGroup, shaftX, shaftZ, baseY, floorH, numFloors);
        }

        for (let f = 0; f < numFloors; f++) {
            const floorBottomY = baseY + f * floorH;
            const floorCeilingY = floorBottomY + floorH;

            if (f === numFloors - 1) {
                const ceilingPlane = new THREE.Mesh(
                    new THREE.PlaneGeometry(bW - wallThick * 2, bD - wallThick * 2),
                    ceilingMat
                );
                ceilingPlane.rotation.x = Math.PI / 2;
                ceilingPlane.position.set(x, floorCeilingY - 0.04, z);
                buildingGroup.add(ceilingPlane);
            }

            const cord = new THREE.Mesh(
                new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6),
                railMat
            );
            cord.position.set(x + 1.5, floorCeilingY - 0.22, z + 1.0);
            const shade = new THREE.Mesh(
                new THREE.ConeGeometry(0.45, 0.26, 18, 1, true),
                new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, side: THREE.DoubleSide })
            );
            shade.position.set(x + 1.5, floorCeilingY - 0.45, z + 1.0);
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), lampMat);
            bulb.position.set(x + 1.5, floorCeilingY - 0.52, z + 1.0);
            buildingGroup.add(cord, shade, bulb);

            if (f < 2 || zone === 'skyscraper') {
                const rug = new THREE.Mesh(
                    new THREE.CylinderGeometry(2.1, 2.1, 0.03, 28),
                    new THREE.MeshStandardMaterial({ map: interiorTheme.rug, roughness: 0.92 })
                );
                rug.scale.set(1.25, 1, 0.95);
                rug.position.set(x + 0.5, floorBottomY + 0.015, z + 1.8);
                rug.receiveShadow = true;
                buildingGroup.add(rug);

                const tableTop = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.9, 0.85, 0.08, 22),
                    new THREE.MeshStandardMaterial({ color: 0x3f2310, roughness: 0.45 })
                );
                tableTop.position.set(x + 0.5, floorBottomY + 0.52, z + 1.8);
                tableTop.castShadow = true;
                const pedestal = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.14, 0.42, 0.48, 16),
                    railMat
                );
                pedestal.position.set(x + 0.5, floorBottomY + 0.24, z + 1.8);
                buildingGroup.add(tableTop, pedestal);

                if (f === 0) {
                    const counter = this.createBeveledCounter(3.1, 0.95, 1.02);
                    counter.position.set(x + 0.5, floorBottomY, z - 0.8);
                    buildingGroup.add(counter);

                    this.colliders.push({
                        minX: counter.position.x - 1.55,
                        maxX: counter.position.x + 1.55,
                        minZ: counter.position.z - 0.5,
                        maxZ: counter.position.z + 0.5,
                        height: 1.2,
                        minFloorY: floorBottomY - 0.3,
                        maxFloorY: floorBottomY + 1.5,
                        isDoor: false
                    });
                }
            }

            if (f > 0) {
                const innerW = bW - wallThick * 2;
                const innerD = bD - wallThick * 2;

                const rightW = (x + bW / 2 - wallThick) - (stairCenterX + stairW / 2);
                if (rightW > 0.5) {
                    const rightSlab = new THREE.Mesh(new THREE.BoxGeometry(rightW, 0.22, innerD), floorMat);
                    rightSlab.position.set(
                        stairCenterX + stairW / 2 + rightW / 2,
                        floorBottomY,
                        z
                    );
                    rightSlab.receiveShadow = true;
                    buildingGroup.add(rightSlab);

                    this.floorSlabs.push({
                        minX: rightSlab.position.x - rightW / 2,
                        maxX: rightSlab.position.x + rightW / 2,
                        minZ: z - innerD / 2,
                        maxZ: z + innerD / 2,
                        topY: floorBottomY + 0.11
                    });
                }

                const frontStartZ = stairCenterZ + stairL / 2;
                const frontEndZ = z + bD / 2 - wallThick;
                const frontLen = frontEndZ - frontStartZ;
                if (frontLen > 0.5) {
                    const frontSlab = new THREE.Mesh(
                        new THREE.BoxGeometry(stairW + 0.8, 0.22, frontLen),
                        floorMat
                    );
                    frontSlab.position.set(stairCenterX, floorBottomY, frontStartZ + frontLen / 2);
                    frontSlab.receiveShadow = true;
                    buildingGroup.add(frontSlab);

                    this.floorSlabs.push({
                        minX: stairCenterX - (stairW + 0.8) / 2,
                        maxX: stairCenterX + (stairW + 0.8) / 2,
                        minZ: frontStartZ,
                        maxZ: frontEndZ,
                        topY: floorBottomY + 0.11
                    });
                }
            } else {
                const groundSlab = new THREE.Mesh(
                    new THREE.BoxGeometry(bW - wallThick, 0.2, bD - wallThick),
                    floorMat
                );
                groundSlab.position.set(x, baseY + 0.1, z);
                groundSlab.receiveShadow = true;
                buildingGroup.add(groundSlab);
            }

            const rampLen = stairL - 0.6;
            const rampAngle = Math.atan2(floorH, rampLen);
            const rampDiag = Math.hypot(floorH, rampLen);
            const ramp = new THREE.Mesh(new THREE.BoxGeometry(stairW - 0.3, 0.22, rampDiag), stairMat);
            ramp.position.set(stairCenterX, floorBottomY + floorH / 2, stairCenterZ);
            ramp.rotation.x = rampAngle;
            ramp.castShadow = true;
            ramp.receiveShadow = true;
            buildingGroup.add(ramp);

            const railCurve = new THREE.LineCurve3(
                new THREE.Vector3(stairCenterX + stairW / 2 - 0.2, floorBottomY + 0.95, stairCenterZ + rampLen / 2),
                new THREE.Vector3(stairCenterX + stairW / 2 - 0.2, floorCeilingY + 0.95, stairCenterZ - rampLen / 2)
            );
            const railMesh = new THREE.Mesh(
                new THREE.TubeGeometry(railCurve, 8, 0.04, 8, false),
                railMat
            );
            buildingGroup.add(railMesh);

            this.floorSlabs.push({
                isRamp: true,
                minX: stairCenterX - stairW / 2,
                maxX: stairCenterX + stairW / 2,
                minZ: stairCenterZ - rampLen / 2,
                maxZ: stairCenterZ + rampLen / 2,
                startY: floorBottomY,
                endY: floorCeilingY
            });

            // Back wall
            const backWall = new THREE.Mesh(new THREE.BoxGeometry(bW, floorH, wallThick), exteriorMat);
            backWall.position.set(x, floorBottomY + floorH / 2, z - bD / 2 + wallThick / 2);
            backWall.castShadow = true;
            backWall.receiveShadow = true;
            buildingGroup.add(backWall);

            const backLining = new THREE.Mesh(
                new THREE.PlaneGeometry(bW - wallThick * 2, floorH - 0.1),
                wallInnerMat
            );
            backLining.position.set(x, floorBottomY + floorH / 2, z - bD / 2 + wallThick + 0.02);
            buildingGroup.add(backLining);

            this.addSolidWallCollider(
                x - bW / 2,
                x + bW / 2,
                z - bD / 2,
                z - bD / 2 + wallThick,
                floorBottomY,
                floorCeilingY
            );

            // Left wall
            const leftWall = new THREE.Mesh(
                new THREE.BoxGeometry(wallThick, floorH, bD - wallThick * 2),
                exteriorMat
            );
            leftWall.position.set(x - bW / 2 + wallThick / 2, floorBottomY + floorH / 2, z);
            leftWall.castShadow = true;
            leftWall.receiveShadow = true;
            buildingGroup.add(leftWall);

            const leftLining = new THREE.Mesh(
                new THREE.PlaneGeometry(bD - wallThick * 2, floorH - 0.1),
                wallInnerMat
            );
            leftLining.rotation.y = Math.PI / 2;
            leftLining.position.set(x - bW / 2 + wallThick + 0.02, floorBottomY + floorH / 2, z);
            buildingGroup.add(leftLining);

            this.addSolidWallCollider(
                x - bW / 2,
                x - bW / 2 + wallThick,
                z - bD / 2 + wallThick,
                z + bD / 2 - wallThick,
                floorBottomY,
                floorCeilingY
            );

            // Right wall
            const rightWall = new THREE.Mesh(
                new THREE.BoxGeometry(wallThick, floorH, bD - wallThick * 2),
                exteriorMat
            );
            rightWall.position.set(x + bW / 2 - wallThick / 2, floorBottomY + floorH / 2, z);
            rightWall.castShadow = true;
            rightWall.receiveShadow = true;
            buildingGroup.add(rightWall);

            const rightLining = new THREE.Mesh(
                new THREE.PlaneGeometry(bD - wallThick * 2, floorH - 0.1),
                wallInnerMat
            );
            rightLining.rotation.y = -Math.PI / 2;
            rightLining.position.set(x + bW / 2 - wallThick - 0.02, floorBottomY + floorH / 2, z);
            buildingGroup.add(rightLining);

            this.addSolidWallCollider(
                x + bW / 2 - wallThick,
                x + bW / 2,
                z - bD / 2 + wallThick,
                z + bD / 2 - wallThick,
                floorBottomY,
                floorCeilingY
            );

            // Front wall split around doorway
            const sideWallW = (bW - wallThick * 2 - doorWidth) / 2;
            const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, floorH, wallThick), exteriorMat);
            frontLeft.position.set(
                x - doorWidth / 2 - sideWallW / 2,
                floorBottomY + floorH / 2,
                z + bD / 2 - wallThick / 2
            );
            frontLeft.castShadow = true;
            buildingGroup.add(frontLeft);
            this.addSolidWallCollider(
                frontLeft.position.x - sideWallW / 2,
                frontLeft.position.x + sideWallW / 2,
                z + bD / 2 - wallThick,
                z + bD / 2,
                floorBottomY,
                floorCeilingY
            );

            const frontRight = new THREE.Mesh(new THREE.BoxGeometry(sideWallW, floorH, wallThick), exteriorMat);
            frontRight.position.set(
                x + doorWidth / 2 + sideWallW / 2,
                floorBottomY + floorH / 2,
                z + bD / 2 - wallThick / 2
            );
            frontRight.castShadow = true;
            buildingGroup.add(frontRight);
            this.addSolidWallCollider(
                frontRight.position.x - sideWallW / 2,
                frontRight.position.x + sideWallW / 2,
                z + bD / 2 - wallThick,
                z + bD / 2,
                floorBottomY,
                floorCeilingY
            );

            const lintelH = floorH - doorHeight;
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, lintelH, wallThick), exteriorMat);
            lintel.position.set(x, floorBottomY + doorHeight + lintelH / 2, z + bD / 2 - wallThick / 2);
            buildingGroup.add(lintel);

            if (f === 0) {
                const hingeGroup = new THREE.Group();
                hingeGroup.position.set(x - doorWidth / 2, floorBottomY, z + bD / 2 - wallThick / 2);

                const doorLeaf = new THREE.Mesh(
                    new THREE.BoxGeometry(doorWidth, doorHeight, 0.16),
                    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.25 })
                );
                doorLeaf.position.set(doorWidth / 2, doorHeight / 2, 0);
                doorLeaf.castShadow = true;

                const handle = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8),
                    railMat
                );
                handle.rotation.x = Math.PI / 2;
                handle.position.set(doorWidth - 0.25, 1.05, 0.12);

                hingeGroup.add(doorLeaf, handle);
                buildingGroup.add(hingeGroup);

                const doorZ = z + bD / 2 - wallThick / 2;
                const doorCollider = {
                    minX: x - doorWidth / 2,
                    maxX: x + doorWidth / 2,
                    minZ: doorZ - 0.25,
                    maxZ: doorZ + 0.25,
                    minFloorY: -0.5,
                    maxFloorY: 4.2,
                    isDoor: true,
                    enabled: true
                };
                this.colliders.push(doorCollider);

                this.doors.push({
                    hinge: hingeGroup,
                    collider: doorCollider,
                    interactPos: new THREE.Vector3(x, floorBottomY + 1.2, z + bD / 2 + 0.4),
                    isOpen: false,
                    openAngle: -Math.PI * 0.55,
                    currentAngle: 0
                });
            }
        }

        // Solid Roof Deck + Walkable Floor Slab + Roof Access Door
        const roofY = baseY + totalInteriorH;
        const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.4, 0.45, bD + 0.4), floorMat);
        roofSlab.position.set(x, roofY + 0.225, z);
        roofSlab.castShadow = true;
        roofSlab.receiveShadow = true;
        buildingGroup.add(roofSlab);

        this.floorSlabs.push({
            minX: x - (bW + 0.4) / 2,
            maxX: x + (bW + 0.4) / 2,
            minZ: z - (bD + 0.4) / 2,
            maxZ: z + (bD + 0.4) / 2,
            topY: roofY + 0.45
        });

        const bulkheadW = 3.2;
        const bulkheadD = 2.6;
        const bulkheadH = 2.6;
        const bulkheadX = stairCenterX;
        const bulkheadZ = stairCenterZ;

        const bhBack = new THREE.Mesh(new THREE.BoxGeometry(bulkheadW, bulkheadH, 0.3), exteriorMat);
        bhBack.position.set(bulkheadX, roofY + 0.45 + bulkheadH / 2, bulkheadZ - bulkheadD / 2);
        bhBack.castShadow = true;
        buildingGroup.add(bhBack);

        const bhLeft = new THREE.Mesh(new THREE.BoxGeometry(0.3, bulkheadH, bulkheadD), exteriorMat);
        bhLeft.position.set(bulkheadX - bulkheadW / 2, roofY + 0.45 + bulkheadH / 2, bulkheadZ);
        bhLeft.castShadow = true;
        buildingGroup.add(bhLeft);

        const bhRight = new THREE.Mesh(new THREE.BoxGeometry(0.3, bulkheadH, bulkheadD), exteriorMat);
        bhRight.position.set(bulkheadX + bulkheadW / 2, roofY + 0.45 + bulkheadH / 2, bulkheadZ);
        bhRight.castShadow = true;
        buildingGroup.add(bhRight);

        const bhTop = new THREE.Mesh(new THREE.BoxGeometry(bulkheadW + 0.2, 0.25, bulkheadD + 0.2), exteriorMat);
        bhTop.position.set(bulkheadX, roofY + 0.45 + bulkheadH + 0.125, bulkheadZ);
        buildingGroup.add(bhTop);

        this.addSolidWallCollider(
            bulkheadX - bulkheadW / 2 - 0.15,
            bulkheadX + bulkheadW / 2 + 0.15,
            bulkheadZ - bulkheadD / 2 - 0.15,
            bulkheadZ + bulkheadD / 2 + 0.15,
            roofY + 0.3,
            roofY + 0.45 + bulkheadH + 0.4
        );

        const roofDoorW = 1.6;
        const roofDoorH = 2.25;
        const roofHinge = new THREE.Group();
        roofHinge.position.set(
            bulkheadX - roofDoorW / 2,
            roofY + 0.45,
            bulkheadZ + bulkheadD / 2
        );

        const roofDoorLeaf = new THREE.Mesh(
            new THREE.BoxGeometry(roofDoorW, roofDoorH, 0.14),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.55, roughness: 0.3 })
        );
        roofDoorLeaf.position.set(roofDoorW / 2, roofDoorH / 2, 0);
        roofDoorLeaf.castShadow = true;

        const roofHandle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8),
            railMat
        );
        roofHandle.rotation.x = Math.PI / 2;
        roofHandle.position.set(roofDoorW - 0.2, 1.0, 0.1);

        roofHinge.add(roofDoorLeaf, roofHandle);
        buildingGroup.add(roofHinge);

        const roofDoorCollider = {
            minX: bulkheadX - roofDoorW / 2,
            maxX: bulkheadX + roofDoorW / 2,
            minZ: bulkheadZ + bulkheadD / 2 - 0.22,
            maxZ: bulkheadZ + bulkheadD / 2 + 0.22,
            minFloorY: roofY + 0.2,
            maxFloorY: roofY + 0.45 + roofDoorH + 0.5,
            isDoor: true,
            enabled: true
        };
        this.colliders.push(roofDoorCollider);

        this.doors.push({
            hinge: roofHinge,
            collider: roofDoorCollider,
            interactPos: new THREE.Vector3(bulkheadX, roofY + 1.5, bulkheadZ + bulkheadD / 2 + 0.5),
            isOpen: false,
            openAngle: -Math.PI * 0.55,
            currentAngle: 0
        });

        if (zone === 'skyscraper') {
            const hvacMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
            const hvac1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 2.4), hvacMat);
            hvac1.position.set(x + 0.4, roofY + 0.45 + 0.75, z + 1.8);
            hvac1.castShadow = true;

            buildingGroup.add(hvac1);
            this.addSolidWallCollider(
                hvac1.position.x - 1.6,
                hvac1.position.x + 1.6,
                hvac1.position.z - 1.2,
                hvac1.position.z + 1.2,
                roofY + 0.3,
                roofY + 2.2
            );
        }

        const trim = new THREE.Mesh(
            new THREE.BoxGeometry(bW + 0.6, 0.32, bD + 0.6),
            new THREE.MeshBasicMaterial({ color: trimColor })
        );
        trim.position.set(x, roofY + 0.55, z);
        buildingGroup.add(trim);

        this.scene.add(buildingGroup);
        return roofY;
    }

    getGroundHeightAt(x, z, currentFeetY) {
        let bestY = 0;

        for (const slab of this.floorSlabs) {
            if (x < slab.minX || x > slab.maxX || z < slab.minZ || z > slab.maxZ) continue;

            if (slab.isRamp) {
                const t = THREE.MathUtils.clamp((slab.maxZ - z) / (slab.maxZ - slab.minZ), 0, 1);
                const rampY = THREE.MathUtils.lerp(slab.startY, slab.endY, t);
                if (rampY <= currentFeetY + 0.75 && rampY >= bestY) {
                    bestY = rampY;
                }
            } else if (slab.topY <= currentFeetY + 0.75 && slab.topY >= bestY) {
                bestY = slab.topY;
            }
        }

        return bestY;
    }

    getNearestDoor(pos) {
        let nearest = null;
        let minDist = CONFIG.WORLD.DOOR_INTERACT_DIST;

        for (const d of this.doors) {
            const dist = pos.distanceTo(d.interactPos);
            if (dist < minDist) {
                minDist = dist;
                nearest = d;
            }
        }
        return nearest;
    }

    toggleNearestDoor(pos) {
        const door = this.getNearestDoor(pos);
        if (!door) return null;
        door.isOpen = !door.isOpen;
        door.collider.enabled = !door.isOpen;
        return door;
    }

    buildCity() {
        const half = CONFIG.WORLD.SIZE / 2;
        const step = CONFIG.WORLD.BLOCK_SIZE;
        const roadW = CONFIG.WORLD.ROAD_WIDTH;

        const districtMaterials = {
            house: [
                TextureGenerator.createBuildingTextures('#fef3c7', '#1e3a8a', 'house'),
                TextureGenerator.createBuildingTextures('#e2e8f0', '#7f1d1d', 'house'),
                TextureGenerator.createBuildingTextures('#fde2e4', '#14532d', 'house')
            ].map(tex => new THREE.MeshStandardMaterial({
                map: tex.map,
                bumpMap: tex.bumpMap,
                bumpScale: 0.08,
                roughness: 0.7,
                metalness: 0.05
            })),
            residential: [
                TextureGenerator.createBuildingTextures('#f5ebe0', '#fbbf24', 'residential'),
                TextureGenerator.createBuildingTextures('#ede0d4', '#38bdf8', 'residential')
            ].map(tex => new THREE.MeshStandardMaterial({
                map: tex.map,
                bumpMap: tex.bumpMap,
                bumpScale: 0.08,
                roughness: 0.62,
                metalness: 0.08
            })),
            commercial: [
                TextureGenerator.createBuildingTextures('#d8e2dc', '#0284c7', 'commercial'),
                TextureGenerator.createBuildingTextures('#e7dfd3', '#b45309', 'commercial'),
                TextureGenerator.createBuildingTextures('#cbd5e1', '#1e293b', 'commercial')
            ].map(tex => new THREE.MeshStandardMaterial({
                map: tex.map,
                bumpMap: tex.bumpMap,
                bumpScale: 0.08,
                roughness: 0.45,
                metalness: 0.2
            })),
            skyscraper: [
                TextureGenerator.createBuildingTextures('#0f172a', '#38bdf8', 'skyscraper'),
                TextureGenerator.createBuildingTextures('#1e293b', '#94a3b8', 'skyscraper')
            ].map(tex => new THREE.MeshStandardMaterial({
                map: tex.map,
                bumpMap: tex.bumpMap,
                bumpScale: 0.06,
                roughness: 0.22,
                metalness: 0.6
            }))
        };

        const ceilingTex = TextureGenerator.createCeilingTexture();
        const interiorThemes = {
            house: {
                floor: TextureGenerator.createInteriorFloorTextures('#8b5a2b', '#6b4423'),
                wall: TextureGenerator.createInteriorWallTextures('#fef3c7', '#78350f', '#fde68a'),
                rug: TextureGenerator.createRugTexture('#9f1239', '#fbbf24'),
                ceiling: ceilingTex
            },
            residential: {
                floor: TextureGenerator.createInteriorFloorTextures('#7c4d25', '#5c3718'),
                wall: TextureGenerator.createInteriorWallTextures('#f5ebe0', '#334155', '#e2e8f0'),
                rug: TextureGenerator.createRugTexture('#7f1d1d', '#f59e0b'),
                ceiling: ceilingTex
            },
            commercial: {
                floor: TextureGenerator.createInteriorFloorTextures('#6b4423', '#4a2e16'),
                wall: TextureGenerator.createInteriorWallTextures('#f1e7d8', '#1e293b', '#cbd5e1'),
                rug: TextureGenerator.createRugTexture('#0369a1', '#f8fafc'),
                ceiling: ceilingTex
            },
            skyscraper: {
                floor: TextureGenerator.createInteriorFloorTextures('#475569', '#334155'),
                wall: TextureGenerator.createInteriorWallTextures('#e2e8f0', '#0f172a', '#38bdf8'),
                rug: TextureGenerator.createRugTexture('#1e1b4b', '#38bdf8'),
                ceiling: ceilingTex
            }
        };

        const billboards = [
            TextureGenerator.createBillboardTexture('VICE BEACH', 'WELCOME TO LEONIDA', '#ff2a85', '#7209b7'),
            TextureGenerator.createBillboardTexture('PISGWASSER', 'EXPORT LAGER', '#f77f00', '#d62828'),
            TextureGenerator.createBillboardTexture('MALIBU CLUB', 'OPEN ALL NIGHT', '#3a0ca3', '#4cc9f0')
        ];

        const yellowMat = new THREE.MeshBasicMaterial({ color: 0xffbe0b });
        for (let coord = -half + step; coord <= half - step; coord += step) {
            const lineX1 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, CONFIG.WORLD.SIZE), yellowMat);
            lineX1.rotation.x = -Math.PI / 2;
            lineX1.position.set(coord - 0.24, 0.02, 0);
            this.scene.add(lineX1);

            const lineX2 = lineX1.clone();
            lineX2.position.x = coord + 0.24;
            this.scene.add(lineX2);

            const lineZ1 = new THREE.Mesh(new THREE.PlaneGeometry(CONFIG.WORLD.SIZE, 0.2), yellowMat);
            lineZ1.rotation.x = -Math.PI / 2;
            lineZ1.position.set(0, 0.02, coord - 0.24);
            this.scene.add(lineZ1);

            const lineZ2 = lineZ1.clone();
            lineZ2.position.z = coord + 0.24;
            this.scene.add(lineZ2);
        }

        const blockW = step - roadW;
        const sidewalkGeo = this.createRoundedSidewalkGeometry(blockW, blockW, 2.8, 0.2);
        const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.88 });

        let blockIndex = 0;

        for (let x = -half + step / 2; x < half; x += step) {
            for (let z = -half + step / 2; z < half; z += step) {
                blockIndex++;

                const walk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
                walk.position.set(x, 0.24, z);
                walk.receiveShadow = true;
                this.scene.add(walk);

                this.createStreetLight(x + blockW / 2 - 1.2, z + blockW / 2 - 1.2, Math.PI * 0.25);
                if (blockIndex % 2 === 0) {
                    this.createStreetLight(x - blockW / 2 + 1.2, z - blockW / 2 + 1.2, -Math.PI * 0.75);
                    this.createFireHydrant(x + blockW / 2 - 1.1, z - 4);
                }

                const zone = this.getDistrictForBlock(x, z, blockIndex);
                const isBeachfront = x > half - step;
                const matList = districtMaterials[zone];
                const mat = matList[blockIndex % matList.length];
                const theme = interiorThemes[zone];

                if (zone === 'house') {
                    const hW = blockW - 11.5;
                    const hD = blockW - 11.5;
                    this.createHouseStructure(x, z, hW, hD, mat, theme, blockIndex);
                    this.buildings.push({ x, z, w: hW, d: hD, zone });
                } else {
                    const bW = zone === 'skyscraper' ? blockW - 5.4 : zone === 'residential' ? blockW - 7.6 : blockW - 6.5;
                    const bD = zone === 'skyscraper' ? blockW - 5.4 : zone === 'residential' ? blockW - 7.6 : blockW - 6.5;
                    const trimColor = zone === 'skyscraper' ? 0x38bdf8 : isBeachfront ? 0xff2a85 : 0xffbe0b;

                    const roofY = this.createMultiFloorBuilding(x, z, bW, bD, mat, trimColor, blockIndex, theme, zone);

                    if (zone === 'commercial' && blockIndex % 5 === 0) {
                        const bbTex = billboards[blockIndex % billboards.length];
                        const bbMesh = new THREE.Mesh(
                            new THREE.BoxGeometry(16, 8, 0.5),
                            new THREE.MeshBasicMaterial({ map: bbTex })
                        );
                        bbMesh.position.set(x, roofY + 4.8, z + bD / 2 - 1);
                        this.scene.add(bbMesh);
                    }

                    this.buildings.push({ x, z, w: bW, d: bD, zone });
                }

                this.createPalmTree(x + blockW / 2 - 1.3, z - 6);
                if (isBeachfront || zone === 'house' || zone === 'residential') {
                    this.createPalmTree(x + blockW / 2 - 1.3, z + 6);
                }
            }
        }
    }

    createStreetLight(x, z, rotY = 0) {
        const group = new THREE.Group();
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 });

        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 5.2, 0),
            new THREE.Vector3(0.4, 6.4, 0),
            new THREE.Vector3(1.6, 6.5, 0)
        ]);
        const poleGeo = new THREE.TubeGeometry(curve, 14, 0.1, 8, false);
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.castShadow = true;
        group.add(pole);

        const fixture = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.14, 0.45, 4, 8),
            new THREE.MeshBasicMaterial({ color: 0xffedd8 })
        );
        fixture.rotation.z = Math.PI / 2;
        fixture.position.set(1.65, 6.45, 0);
        group.add(fixture);

        group.position.set(x, 0.24, z);
        group.rotation.y = rotY;
        this.scene.add(group);
    }

    createFireHydrant(x, z) {
        const group = new THREE.Group();
        const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.35 });

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.65, 12), redMat);
        body.position.y = 0.325;
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), redMat);
        cap.position.y = 0.65;
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), redMat);
        nozzle.rotation.z = Math.PI / 2;
        nozzle.position.y = 0.48;

        group.add(body, cap, nozzle);
        group.position.set(x, 0.24, z);
        this.scene.add(group);
    }

    createPalmTree(x, z) {
        const group = new THREE.Group();
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.92 });

        const bendX = (Math.random() - 0.5) * 0.9;
        const bendZ = (Math.random() - 0.5) * 0.9;
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(bendX * 0.4, 2.5, bendZ * 0.4),
            new THREE.Vector3(bendX * 0.85, 5.2, bendZ * 0.85),
            new THREE.Vector3(bendX, 7.6, bendZ)
        ]);
        const trunkGeo = new THREE.TubeGeometry(curve, 14, 0.22, 8, false);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.castShadow = true;
        group.add(trunk);

        const crown = new THREE.Group();
        crown.position.set(bendX, 7.55, bendZ);
        const frondMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.55, side: THREE.DoubleSide });

        const frondShape = new THREE.Shape();
        frondShape.moveTo(0, 0);
        frondShape.quadraticCurveTo(0.45, 1.5, 0.15, 3.6);
        frondShape.lineTo(0, 3.9);
        frondShape.lineTo(-0.15, 3.6);
        frondShape.quadraticCurveTo(-0.45, 1.5, 0, 0);

        const frondGeo = new THREE.ShapeGeometry(frondShape, 8);
        const fPos = frondGeo.attributes.position;
        for (let i = 0; i < fPos.count; i++) {
            const y = fPos.getY(i);
            fPos.setZ(i, -(y * y) * 0.08);
        }
        frondGeo.computeVertexNormals();

        for (let i = 0; i < 9; i++) {
            const frond = new THREE.Mesh(frondGeo, frondMat);
            frond.rotation.x = Math.PI / 2 - 0.25;

            const pivot = new THREE.Group();
            pivot.rotation.y = (i * Math.PI * 2) / 9 + Math.random() * 0.25;
            pivot.add(frond);
            crown.add(pivot);
        }

        group.add(crown);
        group.position.set(x, 0.24, z);
        this.scene.add(group);
        this.palmTrees.push(crown);
    }

    buildBeachProps() {
        const beachX = CONFIG.WORLD.SIZE / 2 + 26;
        const umbrellaColors = [0xff2a85, 0x00f0ff, 0xffbe0b, 0xffffff];

        for (let z = -160; z <= 160; z += 34) {
            const color = umbrellaColors[Math.abs(z / 34) % umbrellaColors.length];
            const ux = beachX + Math.random() * 10;

            const canopy = new THREE.Mesh(
                new THREE.SphereGeometry(2.1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
                new THREE.MeshStandardMaterial({ color, roughness: 0.65, side: THREE.DoubleSide })
            );
            canopy.position.set(ux, 0.45, z);
            canopy.rotation.z = 0.14;
            canopy.castShadow = true;
            this.scene.add(canopy);

            const pole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.05, 0.05, 2.3),
                new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5 })
            );
            pole.position.set(ux, 1.15, z);
            this.scene.add(pole);
        }
    }

    update(time, dt = 0.016, player = null) {
        if (this.oceanMesh && this.oceanBasePositions) {
            const pos = this.oceanMesh.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) {
                const bx = this.oceanBasePositions[i * 3];
                const by = this.oceanBasePositions[i * 3 + 1];
                const wave = Math.sin(bx * 0.08 + time * 1.8) * 0.18 + Math.cos(by * 0.06 + time * 1.3) * 0.14;
                pos.setZ(i, wave);
            }
            pos.needsUpdate = true;
            this.oceanMesh.geometry.computeVertexNormals();
        }

        for (let i = 0; i < this.palmTrees.length; i++) {
            this.palmTrees[i].rotation.z = Math.sin(time * 1.6 + i) * 0.045;
        }

        for (const d of this.doors) {
            const target = d.isOpen ? d.openAngle : 0;
            d.currentAngle = THREE.MathUtils.lerp(d.currentAngle, target, 10 * dt);
            d.hinge.rotation.y = d.currentAngle;
        }

        // Update skyscraper elevators & bi-parting landing doors
        for (const el of this.elevators) {
            const targetY = el.stops[el.targetStopIndex].y;
            const prevY = el.currentY;

            if (el.moving) {
                const diff = targetY - el.currentY;
                const stepY = Math.sign(diff) * Math.min(Math.abs(diff), 14.0 * dt);
                el.currentY += stepY;
                el.cabGroup.position.y = el.currentY;
                el.cabSlab.topY = el.currentY + 0.16;

                if (player && el.ridingPlayer) {
                    const deltaY = el.currentY - prevY;
                    player.feetY += deltaY;
                    player.position.y += deltaY;
                }

                if (Math.abs(targetY - el.currentY) < 0.02) {
                    el.currentY = targetY;
                    el.cabGroup.position.y = targetY;
                    el.cabSlab.topY = targetY + 0.16;
                    el.currentStopIndex = el.targetStopIndex;
                    el.moving = false;
                    el.ridingPlayer = false;
                }
            }

            for (const ld of el.landingDoors) {
                const shouldOpen = !el.moving && ld.stopIndex === el.currentStopIndex;
                const targetOpen = shouldOpen ? 1 : 0;
                ld.openProgress = THREE.MathUtils.lerp(ld.openProgress, targetOpen, 8 * dt);
                ld.leftDoor.position.x = ld.closedLeftX - ld.openProgress * ld.openOffset;
                ld.rightDoor.position.x = ld.closedRightX + ld.openProgress * ld.openOffset;
                ld.collider.enabled = ld.openProgress < 0.65;
            }
        }
    }

    checkCollision(x, z, radius, currentFeetY = 0) {
        const eastLimit = CONFIG.WORLD.SIZE / 2 + 45;
        if (x > eastLimit) {
            return true;
        }

        for (const c of this.colliders) {
            if (c.isDoor && !c.enabled) continue;
            if (c.minFloorY !== undefined && c.maxFloorY !== undefined) {
                if (currentFeetY < c.minFloorY || currentFeetY > c.maxFloorY) continue;
            }
            if (x + radius > c.minX && x - radius < c.maxX &&
                z + radius > c.minZ && z - radius < c.maxZ) {
                return true;
            }
        }
        return false;
    }
}
