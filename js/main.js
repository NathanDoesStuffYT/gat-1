import * as THREE from 'three';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/environments/RoomEnvironment.js';
import { AudioEngine } from './audio.js';
import { World } from './world.js';
import { Player } from './player.js';
import { VehicleManager } from './vehicles.js';
import { EntityManager } from './entities.js';
import { HUD } from './hud.js';

class Game {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1400);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;
        document.body.appendChild(this.renderer.domElement);

        const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environmentIntensity = 0.55;
        pmremGenerator.dispose();

        this.audio = new AudioEngine();
        this.world = new World(this.scene);
        this.vehicleManager = new VehicleManager(this.scene, this.world);
        this.entityManager = new EntityManager(this.scene, this.world, this.vehicleManager, this.audio);
        this.player = new Player(this.camera, this.scene, this.world, this.audio);
        this.hud = new HUD();

        this.input = {
            forward: false, backward: false,
            left: false, right: false,
            shift: false, jump: false,
            firing: false
        };

        this.isLocked = false;
        this.activeElevator = null;
        this.elevatorMenuOpen = false;
        this.lastTime = performance.now();

        this.bindEvents();
        this.loop();
    }

    handleCrime(stars) {
        this.entityManager.addWantedLevel(stars, this.player.position);
    }

    openElevatorMenu(elevator) {
        const menu = document.getElementById('elevator-menu');
        const grid = document.getElementById('elev-floor-grid');
        const readout = document.getElementById('elev-current-floor');
        if (!menu || !grid || !readout) return;

        this.activeElevator = elevator;
        this.elevatorMenuOpen = true;
        this.input.firing = false;
        this.player.setScoped(false);

        const currentStop = elevator.stops[elevator.currentStopIndex];
        readout.textContent = currentStop ? `FL ${currentStop.label}` : 'FL L';

        grid.innerHTML = '';
        for (let i = elevator.stops.length - 1; i >= 0; i--) {
            const st = elevator.stops[i];
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'elev-btn' + (i === elevator.currentStopIndex ? ' active' : '');
            btn.textContent = st.label;
            btn.addEventListener('click', () => {
                this.world.commandElevator(elevator, i, this.player);
                this.audio.playDoorToggle(false, this.player.position);
                this.closeElevatorMenu(true);
            });
            grid.appendChild(btn);
        }

        menu.classList.remove('hidden');
        if (document.pointerLockElement) {
            document.exitPointerLock();
        }
    }

    closeElevatorMenu(relock = false) {
        const menu = document.getElementById('elevator-menu');
        if (menu) menu.classList.add('hidden');
        this.elevatorMenuOpen = false;
        this.activeElevator = null;

        if (relock) {
            document.body.requestPointerLock();
        } else {
            const blocker = document.getElementById('blocker');
            if (blocker && !this.isLocked) {
                blocker.style.display = 'flex';
            }
        }
    }

    bindEvents() {
        const blocker = document.getElementById('blocker');
        const elevCloseBtn = document.getElementById('elev-close-btn');

        if (elevCloseBtn) {
            elevCloseBtn.addEventListener('click', () => {
                this.closeElevatorMenu(true);
            });
        }

        blocker.addEventListener('click', () => {
            this.audio.init();
            document.body.requestPointerLock();
        });

        document.addEventListener('pointerlockchange', () => {
            this.isLocked = document.pointerLockElement === document.body;
            if (this.elevatorMenuOpen) {
                blocker.style.display = 'none';
            } else {
                blocker.style.display = this.isLocked ? 'none' : 'flex';
            }
            if (!this.isLocked) {
                this.input.firing = false;
                this.player.setScoped(false);
            }
        });

        document.addEventListener('contextmenu', (e) => {
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (this.isLocked && !this.elevatorMenuOpen) {
                this.player.handleMouseMove(e.movementX, e.movementY);
            }
        });

        document.addEventListener('mousedown', (e) => {
            if (!this.isLocked || this.elevatorMenuOpen) return;
            this.audio.init();
            if (e.button === 0) {
                this.input.firing = true;
                this.player.shoot(this.entityManager, (stars) => this.handleCrime(stars));
            } else if (e.button === 2) {
                this.player.setScoped(true);
            }
        });

        document.addEventListener('mouseup', (e) => {
            if (e.button === 0) {
                this.input.firing = false;
            } else if (e.button === 2) {
                this.player.setScoped(false);
            }
        });

        window.addEventListener('keydown', (e) => {
            if (e.code === 'Escape' && this.elevatorMenuOpen) {
                this.closeElevatorMenu(true);
                return;
            }

            switch (e.code) {
                case 'KeyW': this.input.forward = true; break;
                case 'KeyS': this.input.backward = true; break;
                case 'KeyA': this.input.left = true; break;
                case 'KeyD': this.input.right = true; break;
                case 'ShiftLeft': this.input.shift = true; break;
                case 'Space': this.input.jump = true; break;
                case 'KeyR':
                    if (this.isLocked && !this.elevatorMenuOpen) this.player.startReload();
                    break;
                case 'KeyE':
                    if (this.isLocked && !this.elevatorMenuOpen && !this.player.currentVehicle) {
                        const nearElev = this.world.getNearestElevator(this.player.position);
                        if (nearElev) {
                            this.openElevatorMenu(nearElev);
                        } else {
                            const door = this.world.toggleNearestDoor(this.player.position);
                            if (door) this.audio.playDoorToggle(door.isOpen, door.interactPos);
                        }
                    }
                    break;
                case 'Digit1':
                    if (this.isLocked && !this.elevatorMenuOpen) this.player.selectSlot(0);
                    break;
                case 'Digit2':
                    if (this.isLocked && !this.elevatorMenuOpen) this.player.selectSlot(1);
                    break;
                case 'KeyQ':
                    if (this.isLocked && !this.elevatorMenuOpen) this.player.swapSlot();
                    break;
                case 'KeyM':
                    this.audio.init();
                    this.audio.toggleMute();
                    break;
                case 'KeyF':
                    if (this.isLocked && !this.elevatorMenuOpen) this.player.toggleVehicle(this.vehicleManager);
                    break;
            }
        });

        window.addEventListener('keyup', (e) => {
            switch (e.code) {
                case 'KeyW': this.input.forward = false; break;
                case 'KeyS': this.input.backward = false; break;
                case 'KeyA': this.input.left = false; break;
                case 'KeyD': this.input.right = false; break;
                case 'ShiftLeft': this.input.shift = false; break;
                case 'Space': this.input.jump = false; break;
            }
        });

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    loop() {
        requestAnimationFrame(() => this.loop());

        const now = performance.now();
        const dt = Math.min((now - this.lastTime) / 1000, 0.1);
        this.lastTime = now;

        this.world.update(now * 0.001, dt, this.player);
        this.player.update(
            dt,
            this.input,
            this.isLocked && !this.elevatorMenuOpen,
            this.entityManager,
            (stars) => this.handleCrime(stars)
        );
        this.vehicleManager.update(dt, this.input, this.player, this.entityManager.wantedStars);
        this.entityManager.update(dt, this.player);
        this.hud.update(this.player, this.world, this.vehicleManager, this.entityManager);

        this.audio.setListenerTransform(this.player.position, this.player.yaw);

        let nearestVehicle = null;
        let nearestPolicePos = null;
        let minVehicleDist = Infinity;
        let minPoliceDist = Infinity;

        for (const v of this.vehicleManager.vehicles) {
            const d = Math.hypot(v.position.x - this.player.position.x, v.position.z - this.player.position.z);
            if (d < minVehicleDist) {
                minVehicleDist = d;
                nearestVehicle = v;
            }
            if (v.isPolice && d < minPoliceDist) {
                minPoliceDist = d;
                nearestPolicePos = v.position;
            }
        }

        const currentSpeed = this.player.currentVehicle ? this.player.currentVehicle.speed : 0;
        this.audio.updateContinuous(
            now * 0.001,
            currentSpeed,
            Boolean(this.player.currentVehicle),
            this.entityManager.wantedStars,
            nearestVehicle,
            nearestPolicePos
        );

        this.renderer.render(this.scene, this.camera);
    }
}

window.addEventListener('DOMContentLoaded', () => new Game());
