import * as THREE from 'three';
import { CONFIG } from './config.js';
import { TextureGenerator } from './textures.js';

export class VehicleManager {
    constructor(scene, world) {
        this.scene = scene;
        this.world = world;
        this.vehicles = [];
        this.shadowTex = TextureGenerator.createShadowBlobTexture();

        const carColors = [0xff2a85, 0x00f0ff, 0xffbe0b, 0x38bdf8, 0xf97316, 0xa855f7, 0x4ade80, 0xf43f5e];

        for (let i = 0; i < CONFIG.VEHICLE.INITIAL_CARS; i++) {
            const pos = this.findRoadSpawn(18);
            this.createVehicle(pos.x, pos.z, carColors[i % carColors.length], false, Math.random() * Math.PI * 2);
        }

        for (let i = 0; i < CONFIG.VEHICLE.INITIAL_POLICE; i++) {
            const pos = this.findRoadSpawn(32);
            this.createVehicle(pos.x, pos.z, 0x0f172a, true, Math.random() * Math.PI * 2);
        }
    }

    findRoadSpawn(minDist = 20) {
        const half = CONFIG.WORLD.SIZE / 2;
        const step = CONFIG.WORLD.BLOCK_SIZE;
        const roads = [];
        for (let c = -half + step; c <= half - step; c += step) {
            roads.push(c);
        }

        for (let i = 0; i < 40; i++) {
            const horizontal = Math.random() < 0.5;
            const lane = roads[Math.floor(Math.random() * roads.length)];
            const along = (Math.random() - 0.5) * (CONFIG.WORLD.SIZE - 40);
            const x = horizontal ? along : lane;
            const z = horizontal ? lane : along;
            if (Math.hypot(x, z) >= minDist && !this.world.checkCollision(x, z, 2.5, 0)) {
                return { x, z };
            }
        }
        return { x: 0, z: -25 };
    }

    createVehicle(x, z, colorHex, isPolice = false, rotation = 0) {
        const root = new THREE.Group();
        root.position.set(x, 0, z);
        root.rotation.y = rotation;

        const shadow = new THREE.Mesh(
            new THREE.PlaneGeometry(5.4, 2.8),
            new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false })
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.02;
        root.add(shadow);

        const bodyMat = new THREE.MeshStandardMaterial({
            color: colorHex,
            metalness: 0.72,
            roughness: 0.22
        });
        const trimMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            metalness: 0.4,
            roughness: 0.65
        });
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.9,
            roughness: 0.08
        });

        const cabin = new THREE.Group();

        // Contoured lower chassis via beveled extrusion
        const chassisShape = new THREE.Shape();
        chassisShape.moveTo(-2.15, -0.88);
        chassisShape.lineTo(2.15, -0.88);
        chassisShape.quadraticCurveTo(2.26, -0.88, 2.26, -0.72);
        chassisShape.lineTo(2.26, 0.72);
        chassisShape.quadraticCurveTo(2.26, 0.88, 2.15, 0.88);
        chassisShape.lineTo(-2.15, 0.88);
        chassisShape.quadraticCurveTo(-2.26, 0.88, -2.26, 0.72);
        chassisShape.lineTo(-2.26, -0.72);
        chassisShape.quadraticCurveTo(-2.26, -0.88, -2.15, -0.88);

        const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
            depth: 0.46,
            bevelEnabled: true,
            bevelSegments: 2,
            steps: 1,
            bevelSize: 0.05,
            bevelThickness: 0.05
        });
        chassisGeo.rotateX(Math.PI / 2);

        const lowerBody = new THREE.Mesh(chassisGeo, bodyMat);
        lowerBody.position.y = 0.86;
        lowerBody.castShadow = true;
        lowerBody.receiveShadow = true;
        cabin.add(lowerBody);

        // Tapered cabin greenhouse
        const upperCabin = new THREE.Mesh(
            new THREE.CylinderGeometry(1.08, 1.38, 0.64, 16),
            glassMat
        );
        upperCabin.scale.set(1.05, 1.0, 1.15);
        upperCabin.position.set(-0.12, 1.2, 0);
        upperCabin.castShadow = true;
        cabin.add(upperCabin);

        // Rounded roof cap
        const roofCap = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.76, 0.8, 4, 12),
            bodyMat
        );
        roofCap.rotation.z = Math.PI / 2;
        roofCap.scale.set(1.0, 0.25, 1.05);
        roofCap.position.set(-0.16, 1.52, 0);
        cabin.add(roofCap);

        // Headlights & taillights
        const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
        const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b });
        [-0.64, 0.64].forEach((zOff) => {
            const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), headLightMat);
            hl.scale.set(0.5, 0.8, 1.2);
            hl.position.set(2.28, 0.66, zOff);

            const tl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), tailLightMat);
            tl.scale.set(0.5, 0.8, 1.2);
            tl.position.set(-2.28, 0.66, zOff);

            cabin.add(hl, tl);
        });

        let sirenRed = null;
        let sirenBlue = null;
        if (isPolice) {
            const lightBarBase = new THREE.Mesh(
                new THREE.CapsuleGeometry(0.08, 0.9, 4, 8),
                trimMat
            );
            lightBarBase.rotation.z = Math.PI / 2;
            lightBarBase.position.set(-0.15, 1.62, 0);
            cabin.add(lightBarBase);

            sirenRed = new THREE.Mesh(
                new THREE.SphereGeometry(0.14, 10, 10),
                new THREE.MeshBasicMaterial({ color: 0xff1e42 })
            );
            sirenRed.position.set(-0.15, 1.72, -0.36);

            sirenBlue = new THREE.Mesh(
                new THREE.SphereGeometry(0.14, 10, 10),
                new THREE.MeshBasicMaterial({ color: 0x1d9bf0 })
            );
            sirenBlue.position.set(-0.15, 1.72, 0.36);

            cabin.add(sirenRed, sirenBlue);
        }

        const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 16);
        wheelGeo.rotateX(Math.PI / 2);
        const wheelPositions = [
            [-1.45, 0.42, 0.96],
            [1.45, 0.42, 0.96],
            [-1.45, 0.42, -0.96],
            [1.45, 0.42, -0.96]
        ];
        const wheels = wheelPositions.map(([wx, wy, wz]) => {
            const w = new THREE.Mesh(wheelGeo, trimMat);
            w.position.set(wx, wy, wz);
            w.castShadow = true;
            cabin.add(w);
            return w;
        });

        root.add(cabin);

        const cockpit = new THREE.Group();
        cockpit.visible = false;

        const dash = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.14, 1.5, 4, 8),
            trimMat
        );
        dash.rotation.x = Math.PI / 2;
        dash.position.set(0.75, 1.05, 0);

        const wheelColumn = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.04, 0.25, 8),
            trimMat
        );
        wheelColumn.rotation.z = Math.PI / 2.4;
        wheelColumn.position.set(0.55, 1.12, -0.45);

        const steeringWheel = new THREE.Mesh(
            new THREE.TorusGeometry(0.18, 0.025, 8, 18),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
        );
        steeringWheel.rotation.y = Math.PI / 2.3;
        steeringWheel.position.set(0.45, 1.16, -0.45);

        const hood = new THREE.Mesh(chassisGeo, bodyMat);
        hood.scale.set(0.6, 0.4, 1.0);
        hood.position.set(1.5, 0.85, 0);

        cockpit.add(dash, wheelColumn, steeringWheel, hood);
        root.add(cockpit);

        this.scene.add(root);

        this.vehicles.push({
            mesh: root,
            cabin,
            cockpit,
            wheels,
            sirenRed,
            sirenBlue,
            position: root.position,
            rotation,
            speed: 0,
            steerAngle: 0,
            isPolice,
            exitedOfficers: false,
            driver: null,
            aiTimer: 1 + Math.random() * 2,
            aiTurn: (Math.random() - 0.5) * 0.4
        });
    }

    getNearestVehicle(playerPos) {
        let nearest = null;
        let minDist = CONFIG.VEHICLE.ENTER_DISTANCE;

        for (const v of this.vehicles) {
            if (v.driver && v.driver !== 'player') continue;
            const d = playerPos.distanceTo(v.position);
            if (d < minDist) {
                minDist = d;
                nearest = v;
            }
        }
        return nearest;
    }

    update(dt, input, player, wantedStars = 0) {
        const timeSec = performance.now() * 0.001;

        for (const v of this.vehicles) {
            if (v.isPolice && v.sirenRed && v.sirenBlue) {
                const active = wantedStars > 0 || v.driver === 'player';
                if (active) {
                    const flash = Math.sin(timeSec * 16) > 0;
                    v.sirenRed.material.color.setHex(flash ? 0xff1e42 : 0x450a14);
                    v.sirenBlue.material.color.setHex(!flash ? 0x1d9bf0 : 0x082f49);
                } else {
                    v.sirenRed.material.color.setHex(0x7f1d1d);
                    v.sirenBlue.material.color.setHex(0x1e3a8a);
                }
            }

            if (v.driver === 'player') {
                const accel = CONFIG.VEHICLE.ACCELERATION;
                const maxSpd = CONFIG.VEHICLE.MAX_SPEED;
                const revSpd = -CONFIG.VEHICLE.REVERSE_SPEED;

                if (input.forward) v.speed += accel * dt;
                else if (input.backward) v.speed -= accel * dt;
                else {
                    const damp = Math.min(1, CONFIG.VEHICLE.FRICTION * dt);
                    v.speed = THREE.MathUtils.lerp(v.speed, 0, damp);
                }

                v.speed = THREE.MathUtils.clamp(v.speed, revSpd, maxSpd);

                let steerInput = 0;
                if (input.left) steerInput += 1;
                if (input.right) steerInput -= 1;

                v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, steerInput * 0.45, 10 * dt);

                if (Math.abs(v.speed) > 0.2) {
                    const dir = v.speed >= 0 ? 1 : -1;
                    const turnFactor = Math.min(1, Math.abs(v.speed) / 8);
                    v.rotation += steerInput * CONFIG.VEHICLE.TURN_SPEED * turnFactor * dir * dt;
                }
            } else {
                // Police cruisers stop and hold position once their officers have exited
                if (v.isPolice && v.exitedOfficers) {
                    v.speed = THREE.MathUtils.lerp(v.speed, 0, 8 * dt);
                    v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, 0, 8 * dt);
                } else {
                    v.aiTimer -= dt;
                    if (v.aiTimer <= 0) {
                        v.aiTimer = 1.5 + Math.random() * 2.5;
                        v.aiTurn = (Math.random() - 0.5) * 0.5;
                    }

                    if (v.isPolice && wantedStars > 0) {
                        const targetAngle = Math.atan2(
                            -(player.position.z - v.position.z),
                            player.position.x - v.position.x
                        );
                        let diff = targetAngle - v.rotation;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        v.rotation += THREE.MathUtils.clamp(diff, -2.2 * dt, 2.2 * dt);
                        v.speed = THREE.MathUtils.lerp(v.speed, 22, 3 * dt);
                    } else {
                        v.rotation += v.aiTurn * dt;
                        v.speed = THREE.MathUtils.lerp(v.speed, 9, 2 * dt);
                    }
                }
            }

            const vx = Math.cos(v.rotation) * v.speed;
            const vz = -Math.sin(v.rotation) * v.speed;
            const nextX = v.position.x + vx * dt;
            const nextZ = v.position.z + vz * dt;

            const half = CONFIG.WORLD.PERIMETER_HALF - 3;
            const outOfBounds = Math.abs(nextX) > half || Math.abs(nextZ) > half;

            if (!outOfBounds && !this.world.checkCollision(nextX, nextZ, 2.2, 0)) {
                v.position.x = nextX;
                v.position.z = nextZ;
            } else {
                v.speed *= -0.35;
                if (v.driver !== 'player') {
                    v.rotation += Math.PI * 0.5;
                }
            }

            v.mesh.rotation.y = v.rotation;

            for (let w = 0; w < v.wheels.length; w++) {
                v.wheels[w].rotation.z -= (v.speed * dt) / 0.42;
                if (w === 1 || w === 3) {
                    v.wheels[w].rotation.y = v.steerAngle;
                }
            }
        }
    }
}