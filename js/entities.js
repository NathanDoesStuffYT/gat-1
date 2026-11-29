import * as THREE from 'three';
import { CONFIG } from './config.js';
import { TextureGenerator } from './textures.js';

export class EntityManager {
    constructor(scene, world, vehicleManager, audio) {
        this.scene = scene;
        this.world = world;
        this.vehicleManager = vehicleManager;
        this.audio = audio;

        this.npcs = [];
        this.pickups = [];
        this.tracers = [];
        this.wantedStars = 0;
        this.wantedTimer = 0;
        this.shadowTex = TextureGenerator.createShadowBlobTexture();

        this.spawnEntities(CONFIG.ENTITIES.CIVILIAN_COUNT, 'civilian');
        this.spawnEntities(CONFIG.ENTITIES.RIVAL_COUNT, 'rival');
    }

    findSpawnPosition(minDist = 14) {
        let x = 0;
        let z = 0;
        for (let i = 0; i < 30; i++) {
            x = (Math.random() - 0.5) * (CONFIG.WORLD.SIZE - 40);
            z = (Math.random() - 0.5) * (CONFIG.WORLD.SIZE - 40);
            if (Math.hypot(x, z) >= minDist && !this.world.checkCollision(x, z, 0.9, 0)) {
                return { x, z };
            }
        }
        return { x: 10, z: -12 };
    }

    buildCharacterMesh(role, index) {
        const civilianShirts = [0xff2a85, 0x00f0ff, 0xfbbf24, 0xa855f7, 0xffffff, 0x10b981, 0xf472b6];
        const rivalShirts = [0xdc2626, 0x7e22ce];
        const skinTones = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
        const hairColors = [0x090d16, 0x3b2314, 0x713f12, 0xd97706];

        const isPolice = role === 'police';
        const isRival = role === 'rival';
        const armed = isPolice || isRival;

        const group = new THREE.Group();

        const shadow = new THREE.Mesh(
            new THREE.PlaneGeometry(1.1, 1.1),
            new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false })
        );
        shadow.rotation.x = -Math.PI / 2;
        shadow.position.y = 0.02;
        group.add(shadow);

        const skinMat = new THREE.MeshStandardMaterial({ color: skinTones[index % skinTones.length], roughness: 0.65 });
        const shirtColor = isPolice
            ? 0x1e3a8a
            : isRival
                ? rivalShirts[index % rivalShirts.length]
                : civilianShirts[index % civilianShirts.length];
        const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.68 });
        const pantsMat = new THREE.MeshStandardMaterial({ color: isPolice ? 0x0f172a : 0x1e293b, roughness: 0.8 });
        const hairMat = new THREE.MeshStandardMaterial({ color: hairColors[index % hairColors.length], roughness: 0.85 });

        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.44, 6, 12), shirtMat);
        torso.scale.set(1.15, 1.0, 0.75);
        torso.position.y = 1.12;
        torso.castShadow = true;

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skinMat);
        head.scale.set(0.92, 1.12, 0.98);
        head.position.y = 1.66;
        head.castShadow = true;

        const hair = new THREE.Mesh(
            new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
            hairMat
        );
        hair.scale.set(0.94, 1.12, 1.0);
        hair.position.set(0, 1.67, -0.01);

        if (isPolice) {
            const capBrim = new THREE.Mesh(
                new THREE.CylinderGeometry(0.21, 0.21, 0.03, 16),
                new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
            );
            capBrim.position.set(0, 1.77, 0.03);
            const capCrown = new THREE.Mesh(
                new THREE.CylinderGeometry(0.15, 0.17, 0.1, 16),
                new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 })
            );
            capCrown.position.set(0, 1.83, -0.01);
            group.add(capBrim, capCrown);
        }

        const leftLegPivot = new THREE.Group();
        leftLegPivot.position.set(-0.11, 0.78, 0);
        const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.54, 4, 10), pantsMat);
        leftLeg.position.y = -0.34;
        leftLeg.castShadow = true;
        leftLegPivot.add(leftLeg);

        const rightLegPivot = new THREE.Group();
        rightLegPivot.position.set(0.11, 0.78, 0);
        const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.54, 4, 10), pantsMat);
        rightLeg.position.y = -0.34;
        rightLeg.castShadow = true;
        rightLegPivot.add(rightLeg);

        const leftArmPivot = new THREE.Group();
        leftArmPivot.position.set(-0.28, 1.38, 0);
        const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.46, 4, 10), skinMat);
        leftArm.position.y = -0.26;
        leftArmPivot.add(leftArm);

        const rightArmPivot = new THREE.Group();
        rightArmPivot.position.set(0.28, 1.38, 0);
        const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.46, 4, 10), skinMat);
        rightArm.position.y = -0.26;
        rightArmPivot.add(rightArm);

        group.add(torso, head, hair, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot);

        if (armed) {
            const gunGroup = new THREE.Group();
            const body = new THREE.Mesh(
                new THREE.CapsuleGeometry(0.04, 0.34, 4, 8),
                new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.85, roughness: 0.25 })
            );
            body.rotation.x = Math.PI / 2;
            const barrel = new THREE.Mesh(
                new THREE.CylinderGeometry(0.015, 0.015, 0.46, 8),
                new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9 })
            );
            barrel.rotation.x = Math.PI / 2;
            barrel.position.z = 0.14;
            gunGroup.add(body, barrel);
            gunGroup.position.set(0, -0.45, 0.22);
            rightArmPivot.add(gunGroup);
            rightArmPivot.rotation.x = -0.85;
        }

        return { group, torso, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot };
    }

    spawnEntities(count, role) {
        for (let i = 0; i < count; i++) {
            const parts = this.buildCharacterMesh(role, i);
            const pos = this.findSpawnPosition(role === 'rival' ? 22 : 10);
            parts.group.position.set(pos.x, 0, pos.z);
            this.scene.add(parts.group);

            this.npcs.push({
                mesh: parts.group,
                hitbox: parts.torso,
                leftLeg: parts.leftLegPivot,
                rightLeg: parts.rightLegPivot,
                leftArm: parts.leftArmPivot,
                rightArm: parts.rightArmPivot,
                role,
                isRival: role === 'rival',
                isPolice: role === 'police',
                hp: role === 'rival' ? 75 : role === 'police' ? 85 : 35,
                maxHp: role === 'rival' ? 75 : role === 'police' ? 85 : 35,
                walkPhase: Math.random() * 10,
                angle: Math.random() * Math.PI * 2,
                speed: role === 'police' ? 4.2 : role === 'rival' ? 2.8 : 2.1 + Math.random() * 1.1,
                fireCooldown: 0.75 + Math.random() * 1.0,
                alive: true,
                respawnTimer: 0
            });
        }
    }

    deployPoliceFromCruisers(player) {
        if (this.wantedStars <= 0) {
            for (let i = this.npcs.length - 1; i >= 0; i--) {
                if (this.npcs[i].isPolice) {
                    this.scene.remove(this.npcs[i].mesh);
                    this.npcs.splice(i, 1);
                }
            }
            return;
        }

        const activeOfficers = this.npcs.filter(n => n.isPolice && n.alive).length;
        const maxOfficers = Math.min(12, this.wantedStars * 3);
        if (activeOfficers >= maxOfficers) return;

        for (const v of this.vehicleManager.vehicles) {
            if (!v.isPolice || v.exitedOfficers || v.driver === 'player') continue;
            const dist = Math.hypot(v.position.x - player.position.x, v.position.z - player.position.z);
            if (dist < 42) {
                v.exitedOfficers = true;
                v.speed = 0;
                for (let k = 0; k < 2 && this.npcs.filter(n => n.isPolice && n.alive).length < maxOfficers; k++) {
                    const side = k === 0 ? 1 : -1;
                    const ox = v.position.x + Math.cos(v.rotation) * 2.4 * side;
                    const oz = v.position.z - Math.sin(v.rotation) * 2.4 * side;
                    const spawnPos = this.world.checkCollision(ox, oz, 0.6, 0)
                        ? { x: v.position.x, z: v.position.z + 2.2 }
                        : { x: ox, z: oz };

                    const parts = this.buildCharacterMesh('police', k);
                    parts.group.position.set(spawnPos.x, 0, spawnPos.z);
                    this.scene.add(parts.group);

                    this.npcs.push({
                        mesh: parts.group,
                        hitbox: parts.torso,
                        leftLeg: parts.leftLegPivot,
                        rightLeg: parts.rightLegPivot,
                        leftArm: parts.leftArmPivot,
                        rightArm: parts.rightArmPivot,
                        role: 'police',
                        isRival: false,
                        isPolice: true,
                        hp: 85,
                        maxHp: 85,
                        walkPhase: Math.random() * 10,
                        angle: Math.atan2(player.position.x - spawnPos.x, player.position.z - spawnPos.z),
                        speed: 4.3,
                        fireCooldown: 0.7 + Math.random() * 0.6,
                        alive: true,
                        respawnTimer: 0
                    });
                }
            }
        }
    }

    spawnWeaponPickup(position, weaponKey) {
        const cfg = CONFIG.WEAPONS[weaponKey];
        const group = new THREE.Group();

        const receiver = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.06, 0.48, 4, 10),
            new THREE.MeshStandardMaterial({ color: cfg.color, metalness: 0.85, roughness: 0.2 })
        );
        receiver.rotation.x = Math.PI / 2;
        receiver.position.y = 0.28;

        const barrel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8),
            new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 })
        );
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.3, 0.12);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.45, 0.02, 6, 24),
            new THREE.MeshBasicMaterial({ color: 0xffbe0b })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.05;

        group.add(receiver, barrel, ring);
        group.position.set(position.x, 0.04, position.z);
        this.scene.add(group);

        this.pickups.push({
            mesh: group,
            weaponMesh: receiver,
            barrelMesh: barrel,
            weaponKey,
            ammo: weaponKey === 'rifle' ? 18 : 48,
            ttl: 35
        });
    }

    spawnTracer(startPos, endPos, colorHex = 0xff3b30) {
        const points = [startPos.clone(), endPos.clone()];
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const mat = new THREE.LineBasicMaterial({ color: colorHex });
        const line = new THREE.Line(geo, mat);
        this.scene.add(line);
        this.tracers.push({ line, life: 0.09 });
    }

    addWantedLevel(amount, playerPos) {
        const prev = this.wantedStars;
        this.wantedStars = Math.min(CONFIG.WANTED.MAX_STARS, this.wantedStars + amount);
        this.wantedTimer = CONFIG.WANTED.DECAY_TIME;

        if (this.wantedStars > prev) {
            const angle = Math.random() * Math.PI * 2;
            const spawnX = playerPos.x + Math.cos(angle) * 42;
            const spawnZ = playerPos.z + Math.sin(angle) * 42;

            if (!this.world.checkCollision(spawnX, spawnZ, 2, 0)) {
                this.vehicleManager.createVehicle(spawnX, spawnZ, 0x0f172a, true, angle);
            }
        }
    }

    checkShot(raycaster, damage) {
        const hitboxes = this.npcs.filter(n => n.alive).map(n => n.hitbox);
        const hits = raycaster.intersectObjects(hitboxes);

        if (hits.length > 0) {
            const hitMesh = hits[0].object;
            const npc = this.npcs.find(n => n.hitbox === hitMesh);
            if (npc) {
                npc.hp -= damage;
                if (npc.hp <= 0) {
                    npc.alive = false;
                    npc.mesh.rotation.x = Math.PI / 2;
                    npc.mesh.position.y = 0.22;
                    npc.respawnTimer = 14;

                    if (npc.isRival) {
                        const droppedWeapon = Math.random() < 0.55 ? 'smg' : 'rifle';
                        this.spawnWeaponPickup(npc.mesh.position, droppedWeapon);
                    }
                    return { hit: true, killed: true };
                }
                return { hit: true, killed: false };
            }
        }
        return { hit: false, killed: false };
    }

    update(dt, player) {
        if (this.wantedStars > 0) {
            this.wantedTimer -= dt;
            if (this.wantedTimer <= 0) {
                this.wantedStars--;
                this.wantedTimer = CONFIG.WANTED.DECAY_TIME;
            }
        }

        this.deployPoliceFromCruisers(player);

        for (let i = this.tracers.length - 1; i >= 0; i--) {
            this.tracers[i].life -= dt;
            if (this.tracers[i].life <= 0) {
                this.scene.remove(this.tracers[i].line);
                this.tracers[i].line.geometry.dispose();
                this.tracers.splice(i, 1);
            }
        }

        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const p = this.pickups[i];
            p.ttl -= dt;
            p.weaponMesh.rotation.z += 2.2 * dt;
            p.barrelMesh.rotation.z += 2.2 * dt;

            const dist = Math.hypot(player.position.x - p.mesh.position.x, player.position.z - p.mesh.position.z);
            if (dist < 2.2 && Math.abs(player.feetY - p.mesh.position.y) < 1.5) {
                player.collectWeaponPickup(p.weaponKey, p.ammo);
                this.scene.remove(p.mesh);
                this.pickups.splice(i, 1);
                continue;
            }

            if (p.ttl <= 0) {
                this.scene.remove(p.mesh);
                this.pickups.splice(i, 1);
            }
        }

        for (let i = this.npcs.length - 1; i >= 0; i--) {
            const npc = this.npcs[i];
            if (!npc.alive) {
                npc.respawnTimer -= dt;
                if (npc.respawnTimer <= 0) {
                    if (npc.isPolice && this.wantedStars === 0) {
                        this.scene.remove(npc.mesh);
                        this.npcs.splice(i, 1);
                        continue;
                    }
                    const pos = this.findSpawnPosition(20);
                    npc.alive = true;
                    npc.hp = npc.maxHp;
                    npc.mesh.rotation.x = 0;
                    npc.mesh.position.set(pos.x, 0, pos.z);
                }
                continue;
            }

            const dx = player.position.x - npc.mesh.position.x;
            const dz = player.position.z - npc.mesh.position.z;
            const distToPlayer = Math.hypot(dx, dz);
            let currentSpeed = npc.speed;

            const hostileToPlayer = npc.isRival || (npc.isPolice && this.wantedStars > 0);

            if (hostileToPlayer && distToPlayer < 48) {
                npc.angle = Math.atan2(dx, dz);
                currentSpeed = distToPlayer > 10 ? npc.speed : 0.4;

                npc.fireCooldown -= dt;
                if (npc.fireCooldown <= 0 && distToPlayer < 38) {
                    npc.fireCooldown = npc.isPolice ? 0.85 + Math.random() * 0.5 : 0.95 + Math.random() * 0.7;
                    const muzzlePos = new THREE.Vector3(
                        npc.mesh.position.x,
                        npc.mesh.position.y + 1.35,
                        npc.mesh.position.z
                    );
                    const targetPos = new THREE.Vector3(
                        player.position.x + (Math.random() - 0.5) * 1.4,
                        player.position.y - 0.25 + (Math.random() - 0.5) * 0.8,
                        player.position.z + (Math.random() - 0.5) * 1.4
                    );
                    this.spawnTracer(muzzlePos, targetPos, npc.isPolice ? 0x38bdf8 : 0xff2a85);
                    if (this.audio) {
                        this.audio.playGunshot(npc.isPolice ? 'pistol' : 'smg', muzzlePos);
                    }

                    if (!player.currentVehicle && Math.random() < 0.4) {
                        player.takeDamage(npc.isPolice ? 8 : 9);
                    }
                }
            } else if (!hostileToPlayer && this.wantedStars > 0 && distToPlayer < 26) {
                npc.angle = Math.atan2(
                    npc.mesh.position.x - player.position.x,
                    npc.mesh.position.z - player.position.z
                );
                currentSpeed = 5.6;
            } else if (Math.random() < 0.015) {
                npc.angle += (Math.random() - 0.5) * 1.5;
            }

            npc.walkPhase += dt * currentSpeed * 3.4;
            const swing = Math.sin(npc.walkPhase) * 0.52;
            npc.leftLeg.rotation.x = swing;
            npc.rightLeg.rotation.x = -swing;
            npc.leftArm.rotation.x = -swing * 0.7;
            if (!hostileToPlayer || distToPlayer >= 48) {
                npc.rightArm.rotation.x = swing * 0.7;
            } else {
                npc.rightArm.rotation.x = -0.85;
            }

            const nx = npc.mesh.position.x + Math.sin(npc.angle) * currentSpeed * dt;
            const nz = npc.mesh.position.z + Math.cos(npc.angle) * currentSpeed * dt;

            if (!this.world.checkCollision(nx, nz, 0.5, npc.mesh.position.y)) {
                npc.mesh.position.x = nx;
                npc.mesh.position.z = nz;
                npc.mesh.rotation.y = npc.angle;
            } else {
                npc.angle += Math.PI * 0.6;
            }
        }
    }
}