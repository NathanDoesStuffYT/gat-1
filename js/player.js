import * as THREE from 'three';
import { CONFIG } from './config.js';

export class Player {
    constructor(camera, scene, world, audio) {
        this.camera = camera;
        this.scene = scene;
        this.world = world;
        this.audio = audio;

        this.feetY = 0;
        this.position = new THREE.Vector3(0, CONFIG.PLAYER.EYE_HEIGHT, 0);
        this.velocity = new THREE.Vector3();
        this.yaw = 0;
        this.pitch = 0;
        this.onGround = true;
        this.isScoped = false;

        this.health = CONFIG.PLAYER.MAX_HEALTH;
        this.armor = 75;
        this.cash = 1500;
        this.currentVehicle = null;

        this.fireTimer = 0;
        this.isReloading = false;
        this.reloadTimer = 0;
        this.stepTimer = 0;

        this.slots = ['pistol', null];
        this.activeSlotIndex = 0;

        this.ammoState = {};
        for (const key of Object.keys(CONFIG.WEAPONS)) {
            const cfg = CONFIG.WEAPONS[key];
            this.ammoState[key] = {
                mag: cfg.magSize,
                reserve: cfg.reserveAmmo
            };
        }

        this.setupWeaponViewModel();
        this.applyWeaponVisuals();
    }

    get currentWeaponKey() {
        return this.slots[this.activeSlotIndex] || 'pistol';
    }

    get currentWeaponConfig() {
        return CONFIG.WEAPONS[this.currentWeaponKey];
    }

    get currentAmmo() {
        return this.ammoState[this.currentWeaponKey];
    }

    setupWeaponViewModel() {
        this.gunGroup = new THREE.Group();

        const slideShape = new THREE.Shape();
        slideShape.moveTo(-0.032, -0.035);
        slideShape.lineTo(0.032, -0.035);
        slideShape.lineTo(0.028, 0.038);
        slideShape.quadraticCurveTo(0, 0.048, -0.028, 0.038);
        slideShape.closePath();

        const slideGeo = new THREE.ExtrudeGeometry(slideShape, {
            depth: 0.34,
            bevelEnabled: true,
            bevelSegments: 2,
            steps: 1,
            bevelSize: 0.004,
            bevelThickness: 0.004
        });
        slideGeo.center();

        this.slideMesh = new THREE.Mesh(
            slideGeo,
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.18 })
        );

        this.barrelMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.015, 0.015, 0.42, 12),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.15 })
        );
        this.barrelMesh.rotation.x = Math.PI / 2;
        this.barrelMesh.position.set(0, 0.015, -0.05);

        this.scopeMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.024, 0.024, 0.24, 12),
            new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.85, roughness: 0.2 })
        );
        this.scopeMesh.rotation.x = Math.PI / 2;
        this.scopeMesh.position.set(0, 0.068, 0.02);
        this.scopeMesh.visible = false;

        this.gripMesh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.028, 0.12, 4, 10),
            new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 })
        );
        this.gripMesh.scale.set(0.95, 1.0, 1.25);
        this.gripMesh.position.set(0, -0.09, 0.1);
        this.gripMesh.rotation.x = 0.28;

        this.muzzleFlash = new THREE.Mesh(
            new THREE.SphereGeometry(0.075, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xffbe0b })
        );
        this.muzzleFlash.position.set(0, 0.015, -0.28);
        this.muzzleFlash.visible = false;

        this.gunGroup.add(this.slideMesh, this.barrelMesh, this.scopeMesh, this.gripMesh, this.muzzleFlash);
        this.gunGroup.position.set(0.26, -0.22, -0.44);
        this.camera.add(this.gunGroup);
        this.scene.add(this.camera);
    }

    applyWeaponVisuals() {
        const key = this.currentWeaponKey;
        const cfg = CONFIG.WEAPONS[key];
        this.slideMesh.material.color.setHex(cfg.color);
        this.scopeMesh.visible = key === 'rifle';

        if (key === 'rifle') {
            this.slideMesh.scale.set(1.1, 1.1, 1.65);
            this.barrelMesh.scale.set(1.2, 1.2, 1.65);
        } else if (key === 'shotgun') {
            this.slideMesh.scale.set(1.25, 1.15, 1.4);
            this.barrelMesh.scale.set(1.45, 1.45, 1.3);
        } else if (key === 'smg') {
            this.slideMesh.scale.set(0.95, 1.15, 1.18);
            this.barrelMesh.scale.set(1, 1, 0.95);
        } else {
            this.slideMesh.scale.set(1, 1, 1);
            this.barrelMesh.scale.set(1, 1, 1);
        }
    }

    selectSlot(index) {
        if (index !== 0 && index !== 1) return;
        if (!this.slots[index]) return;
        this.activeSlotIndex = index;
        this.isReloading = false;
        this.reloadTimer = 0;
        this.applyWeaponVisuals();
    }

    swapSlot() {
        const otherIndex = this.activeSlotIndex === 0 ? 1 : 0;
        if (this.slots[otherIndex]) {
            this.selectSlot(otherIndex);
        }
    }

    collectWeaponPickup(weaponKey, bonusAmmo = 24) {
        const cfg = CONFIG.WEAPONS[weaponKey];
        if (!cfg) return;

        const existingIdx = this.slots.indexOf(weaponKey);
        if (existingIdx !== -1) {
            this.ammoState[weaponKey].reserve += bonusAmmo;
            this.selectSlot(existingIdx);
            this.cash += 75;
            return;
        }

        if (this.slots[1] === null) {
            this.slots[1] = weaponKey;
            this.activeSlotIndex = 1;
        } else {
            this.slots[this.activeSlotIndex] = weaponKey;
        }

        this.ammoState[weaponKey] = {
            mag: cfg.magSize,
            reserve: Math.max(this.ammoState[weaponKey].reserve, bonusAmmo)
        };
        this.isReloading = false;
        this.applyWeaponVisuals();
        this.cash += 75;
    }

    setScoped(scoped) {
        this.isScoped = scoped && !this.currentVehicle;
    }

    startReload() {
        const cfg = this.currentWeaponConfig;
        const ammo = this.currentAmmo;
        if (this.isReloading || ammo.mag >= cfg.magSize || ammo.reserve <= 0) return;

        this.isReloading = true;
        this.reloadTimer = cfg.reloadTime;
        if (this.audio) {
            this.audio.playReload();
        }
    }

    takeDamage(amount) {
        if (this.armor > 0) {
            const absorbed = Math.min(this.armor, amount * 0.6);
            this.armor = Math.max(0, this.armor - absorbed);
            amount -= absorbed;
        }
        this.health = Math.max(0, this.health - amount);
        if (this.health <= 0) {
            this.health = CONFIG.PLAYER.MAX_HEALTH;
            this.armor = 50;
            this.cash = Math.max(0, this.cash - 250);
            this.feetY = 0;
            this.position.set(0, CONFIG.PLAYER.EYE_HEIGHT, 0);
        }
    }

    handleMouseMove(dx, dy) {
        const sensitivity = this.isScoped ? 0.0009 : 0.0022;
        this.yaw -= dx * sensitivity;
        this.pitch -= dy * sensitivity;
        this.pitch = THREE.MathUtils.clamp(this.pitch, -Math.PI / 2.2, Math.PI / 2.2);
    }

    toggleVehicle(vehicleManager) {
        if (this.currentVehicle) {
            const v = this.currentVehicle;
            v.driver = null;
            v.cabin.visible = true;
            v.cockpit.visible = false;
            this.feetY = 0;
            this.position.set(
                v.position.x - Math.cos(v.rotation) * 2.6,
                CONFIG.PLAYER.EYE_HEIGHT,
                v.position.z + Math.sin(v.rotation) * 2.6
            );
            this.currentVehicle = null;
            this.gunGroup.visible = true;
        } else {
            const near = vehicleManager.getNearestVehicle(this.position);
            if (near) {
                this.currentVehicle = near;
                near.driver = 'player';
                near.cabin.visible = false;
                near.cockpit.visible = true;
                this.isReloading = false;
                this.isScoped = false;
                this.yaw = near.rotation + Math.PI;
                this.gunGroup.visible = false;
            }
        }
    }

    shoot(entityManager, onCrimeCommitted) {
        if (this.currentVehicle || this.isReloading || this.fireTimer > 0) return;

        const key = this.currentWeaponKey;
        const cfg = CONFIG.WEAPONS[key];
        const ammo = this.currentAmmo;

        if (ammo.mag <= 0) {
            this.startReload();
            return;
        }

        ammo.mag--;
        this.fireTimer = cfg.fireCooldown;
        this.gunGroup.position.z = -0.34;
        this.muzzleFlash.visible = true;
        if (this.audio) {
            this.audio.playGunshot(key, this.position);
        }

        let anyKill = false;
        let anyHit = false;

        for (let p = 0; p < cfg.pellets; p++) {
            const spreadAmount = this.isScoped ? cfg.spread * 0.25 : cfg.spread;
            const spreadVec = new THREE.Vector2(
                (Math.random() - 0.5) * spreadAmount,
                (Math.random() - 0.5) * spreadAmount
            );
            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(spreadVec, this.camera);

            const result = entityManager.checkShot(raycaster, cfg.damage);
            if (result.hit) {
                anyHit = true;
                if (result.killed) anyKill = true;
            }
        }

        if (anyKill) {
            this.cash += 100;
            onCrimeCommitted(1);
        } else if (anyHit) {
            this.cash += 15;
        }

        if (ammo.mag === 0 && ammo.reserve > 0) {
            this.startReload();
        }
    }

    update(dt, input, isLocked, entityManager, onCrimeCommitted) {
        this.fireTimer = Math.max(0, this.fireTimer - dt);
        this.gunGroup.position.z = THREE.MathUtils.lerp(this.gunGroup.position.z, -0.44, 15 * dt);
        if (this.fireTimer < this.currentWeaponConfig.fireCooldown - 0.04) {
            this.muzzleFlash.visible = false;
        }

        if (isLocked && input.firing && this.currentWeaponConfig.auto) {
            this.shoot(entityManager, onCrimeCommitted);
        }

        if (this.isReloading) {
            this.reloadTimer -= dt;
            this.gunGroup.rotation.x = -0.55;
            if (this.reloadTimer <= 0) {
                const cfg = this.currentWeaponConfig;
                const ammo = this.currentAmmo;
                const needed = cfg.magSize - ammo.mag;
                const transfer = Math.min(needed, ammo.reserve);
                ammo.mag += transfer;
                ammo.reserve -= transfer;
                this.isReloading = false;
                this.gunGroup.rotation.x = 0;
            }
        } else {
            this.gunGroup.rotation.x = THREE.MathUtils.lerp(this.gunGroup.rotation.x, 0, 12 * dt);
        }

        const scopeOverlay = document.getElementById('scope-overlay');
        const showScope = this.isScoped && this.currentWeaponKey === 'rifle';
        if (scopeOverlay) {
            scopeOverlay.classList.toggle('hidden', !showScope);
        }
        this.gunGroup.visible = !this.currentVehicle && !showScope;

        let targetFov = 75;
        if (this.isScoped) {
            targetFov = this.currentWeaponConfig.zoomFov;
        }

        if (this.currentVehicle) {
            const v = this.currentVehicle;
            const seatOffsetX = -Math.cos(v.rotation) * 0.45;
            const seatOffsetZ = Math.sin(v.rotation) * 0.45;

            this.position.set(v.position.x + seatOffsetX, v.position.y + 1.28, v.position.z + seatOffsetZ);
            this.camera.position.copy(this.position);

            this.camera.rotation.order = 'YXZ';
            this.camera.rotation.y = this.yaw;
            this.camera.rotation.x = this.pitch;

            targetFov = 75 + Math.abs(v.speed) * 0.45;
            this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 6 * dt);
            this.camera.updateProjectionMatrix();
            return;
        }

        const speed = input.shift ? CONFIG.PLAYER.SPRINT_SPEED : CONFIG.PLAYER.WALK_SPEED;
        const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

        const moveDir = new THREE.Vector3();
        if (isLocked) {
            if (input.forward) moveDir.add(forward);
            if (input.backward) moveDir.sub(forward);
            if (input.right) moveDir.add(right);
            if (input.left) moveDir.sub(right);
        }
        if (moveDir.lengthSq() > 0) moveDir.normalize();

        if (!this.isScoped && input.shift && moveDir.lengthSq() > 0) targetFov = 83;
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 10 * dt);
        this.camera.updateProjectionMatrix();

        const nextX = this.position.x + moveDir.x * speed * dt;
        const nextZ = this.position.z + moveDir.z * speed * dt;

        if (!this.world.checkCollision(nextX, this.position.z, CONFIG.PLAYER.RADIUS, this.feetY)) {
            this.position.x = nextX;
        }
        if (!this.world.checkCollision(this.position.x, nextZ, CONFIG.PLAYER.RADIUS, this.feetY)) {
            this.position.z = nextZ;
        }

        const supportY = this.world.getGroundHeightAt(this.position.x, this.position.z, this.feetY);

        if (isLocked && input.jump && this.onGround) {
            this.velocity.y = CONFIG.PLAYER.JUMP_FORCE;
            this.onGround = false;
        }

        this.velocity.y -= CONFIG.WORLD.GRAVITY * dt;
        this.feetY += this.velocity.y * dt;

        if (this.feetY <= supportY) {
            this.feetY = supportY;
            this.velocity.y = 0;
            this.onGround = true;
        }

        this.position.y = this.feetY + CONFIG.PLAYER.EYE_HEIGHT;

        let headBob = 0;
        if (moveDir.lengthSq() > 0 && this.onGround) {
            const freq = input.shift ? 0.016 : 0.011;
            headBob = Math.sin(performance.now() * freq) * 0.045;
            this.gunGroup.position.y = -0.22 + headBob * 0.35;

            this.stepTimer -= dt;
            if (this.stepTimer <= 0) {
                this.stepTimer = input.shift ? 0.31 : 0.46;
                if (this.audio) {
                    this.audio.playFootstep(input.shift, this.position);
                }
            }
        }

        this.camera.position.set(this.position.x, this.position.y + headBob, this.position.z);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.yaw;
        this.camera.rotation.x = this.pitch;
    }
}