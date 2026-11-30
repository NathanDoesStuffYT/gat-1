import { CONFIG } from './config.js';

export class HUD {
    constructor() {
        this.canvas = document.getElementById('minimap');
        this.ctx = this.canvas.getContext('2d');
        this.starsEl = document.getElementById('wanted-stars');
        this.cashEl = document.getElementById('cash');
        this.slotsEl = document.getElementById('weapon-slots');
        this.weaponEl = document.getElementById('weapon-display');
        this.reloadEl = document.getElementById('reload-status');
        this.promptEl = document.getElementById('interaction-prompt');
        this.healthBar = document.getElementById('health-bar');
        this.armorBar = document.getElementById('armor-bar');
    }

    update(player, world, vehicleManager, entityManager) {
        this.cashEl.textContent = `$${String(player.cash).padStart(8, '0')}`;

        const slot1Name = CONFIG.WEAPONS[player.slots[0]].name;
        const slot2Name = player.slots[1] ? CONFIG.WEAPONS[player.slots[1]].name : 'EMPTY';
        const s1Prefix = player.activeSlotIndex === 0 ? '▶ [1]' : '[1]';
        const s2Prefix = player.activeSlotIndex === 1 ? '▶ [2]' : '[2]';
        this.slotsEl.textContent = `${s1Prefix} ${slot1Name}  |  ${s2Prefix} ${slot2Name}`;

        const wCfg = player.currentWeaponConfig;
        const ammo = player.currentAmmo;
        this.weaponEl.textContent = `${wCfg.name} | ${ammo.mag} / ${ammo.reserve}`;

        if (player.isReloading) {
            this.reloadEl.classList.remove('hidden');
        } else {
            this.reloadEl.classList.add('hidden');
        }

        this.healthBar.style.width = `${Math.max(0, Math.min(100, player.health))}%`;
        this.armorBar.style.width = `${Math.max(0, Math.min(100, player.armor))}%`;

        let starsHTML = '';
        for (let i = 1; i <= 5; i++) {
            starsHTML += i <= entityManager.wantedStars
                ? '<span class="active">★</span>'
                : '<span>★</span>';
        }
        this.starsEl.innerHTML = starsHTML;

        const nearElevator = !player.currentVehicle ? world.getNearestElevator(player.position) : null;
        const nearDoor = !player.currentVehicle ? world.getNearestDoor(player.position) : null;
        const nearCar = !player.currentVehicle ? vehicleManager.getNearestVehicle(player.position) : null;

        if (nearElevator) {
            this.promptEl.innerHTML = 'Press <strong>E</strong> for Elevator Menu';
            this.promptEl.classList.remove('hidden');
        } else if (nearDoor) {
            this.promptEl.innerHTML = nearDoor.isOpen
                ? 'Press <strong>E</strong> to Close Door'
                : 'Press <strong>E</strong> to Open Door';
            this.promptEl.classList.remove('hidden');
        } else if (nearCar) {
            this.promptEl.innerHTML = 'Press <strong>F</strong> to Enter Vehicle';
            this.promptEl.classList.remove('hidden');
        } else {
            this.promptEl.classList.add('hidden');
        }

        this.drawMinimap(player, world, vehicleManager, entityManager);
    }

    drawMinimap(player, world, vehicleManager, entityManager) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        const scale = 0.85;

        ctx.clearRect(0, 0, w, h);

        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(player.yaw);
        ctx.translate(-player.position.x * scale, -player.position.z * scale);

        ctx.fillStyle = '#1e3a2f';
        ctx.fillRect(-500 * scale, -500 * scale, 1000 * scale, 1000 * scale);

        ctx.fillStyle = '#0077b6';
        ctx.fillRect(200 * scale, -500 * scale, 400 * scale, 1000 * scale);

        const pHalf = CONFIG.WORLD.PERIMETER_HALF;
        ctx.strokeStyle = '#ffbe0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-pHalf * scale, -pHalf * scale, pHalf * 2 * scale, pHalf * 2 * scale);

        ctx.fillStyle = '#334155';
        for (const b of world.buildings) {
            ctx.fillRect(
                (b.x - b.w / 2) * scale,
                (b.z - b.d / 2) * scale,
                b.w * scale,
                b.d * scale
            );
        }

        for (const v of vehicleManager.vehicles) {
            ctx.fillStyle = v.isPolice ? '#38bdf8' : '#ffbe0b';
            ctx.beginPath();
            ctx.arc(v.position.x * scale, v.position.z * scale, 3.5, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const npc of entityManager.npcs) {
            if (!npc.alive) continue;
            ctx.fillStyle = npc.isPolice ? '#38bdf8' : npc.isRival ? '#ef4444' : '#94a3b8';
            ctx.beginPath();
            ctx.arc(npc.mesh.position.x * scale, npc.mesh.position.z * scale, npc.isRival || npc.isPolice ? 3 : 2, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const p of entityManager.pickups) {
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(p.mesh.position.x * scale - 2.5, p.mesh.position.z * scale - 2.5, 5, 5);
        }

        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 2 - 6);
        ctx.lineTo(w / 2 - 5, h / 2 + 5);
        ctx.lineTo(w / 2 + 5, h / 2 + 5);
        ctx.closePath();
        ctx.fill();
    }
}
