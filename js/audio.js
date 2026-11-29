export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.engineOsc = null;
        this.engineGain = null;
        this.enginePanner = null;
        this.sirenOsc = null;
        this.sirenGain = null;
        this.sirenPanner = null;
        this.initialized = false;
        this.muted = false;
        this.listenerPos = { x: 0, y: 1.75, z: 0 };
        this.listenerYaw = 0;
    }

    init() {
        if (this.initialized) {
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
            return;
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.4;
        this.masterGain.connect(this.ctx.destination);

        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 55;

        const engineFilter = this.ctx.createBiquadFilter();
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = 260;

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0.0;

        this.enginePanner = this.ctx.createStereoPanner
            ? this.ctx.createStereoPanner()
            : null;

        this.engineOsc.connect(engineFilter);
        engineFilter.connect(this.engineGain);
        if (this.enginePanner) {
            this.engineGain.connect(this.enginePanner);
            this.enginePanner.connect(this.masterGain);
        } else {
            this.engineGain.connect(this.masterGain);
        }
        this.engineOsc.start();

        this.sirenOsc = this.ctx.createOscillator();
        this.sirenOsc.type = 'triangle';
        this.sirenOsc.frequency.value = 640;

        this.sirenGain = this.ctx.createGain();
        this.sirenGain.gain.value = 0.0;

        this.sirenPanner = this.ctx.createStereoPanner
            ? this.ctx.createStereoPanner()
            : null;

        this.sirenOsc.connect(this.sirenGain);
        if (this.sirenPanner) {
            this.sirenGain.connect(this.sirenPanner);
            this.sirenPanner.connect(this.masterGain);
        } else {
            this.sirenGain.connect(this.masterGain);
        }
        this.sirenOsc.start();

        this.initialized = true;
    }

    setListenerTransform(pos, yaw) {
        if (!pos) return;
        const p = pos.position ? pos.position : pos;
        if (Number.isFinite(p.x)) this.listenerPos.x = p.x;
        if (Number.isFinite(p.y)) this.listenerPos.y = p.y;
        if (Number.isFinite(p.z)) this.listenerPos.z = p.z;
        if (Number.isFinite(yaw)) this.listenerYaw = yaw;
    }

    computeSpatialMix(sourcePos, refDistance = 12, maxDistance = 150) {
        if (!sourcePos) {
            return { gain: 1, pan: 0, cutoffHz: 4800 };
        }

        const p = sourcePos.position ? sourcePos.position : sourcePos;
        const sx = Number.isFinite(p.x) ? p.x : this.listenerPos.x;
        const sy = Number.isFinite(p.y) ? p.y : this.listenerPos.y;
        const sz = Number.isFinite(p.z) ? p.z : this.listenerPos.z;

        const dx = sx - this.listenerPos.x;
        const dy = sy - this.listenerPos.y;
        const dz = sz - this.listenerPos.z;
        const dist = Math.hypot(dx, dy, dz);

        if (!Number.isFinite(dist) || dist >= maxDistance) {
            return { gain: 0, pan: 0, cutoffHz: 320 };
        }

        const attenuation = 1 / (1 + Math.pow(dist / refDistance, 1.85));
        const edgeFade = 1 - Math.pow(dist / maxDistance, 2);
        const gain = Math.max(0, Math.min(1, attenuation * edgeFade));

        // Camera forward is (-sin(yaw), 0, -cos(yaw)); camera right is (cos(yaw), 0, -sin(yaw))
        const rightX = Math.cos(this.listenerYaw);
        const rightZ = -Math.sin(this.listenerYaw);
        const fwdX = -Math.sin(this.listenerYaw);
        const fwdZ = -Math.cos(this.listenerYaw);

        const lateral = dx * rightX + dz * rightZ;
        const forward = dx * fwdX + dz * fwdZ;
        const horizLen = Math.max(0.001, Math.hypot(lateral, forward));
        // Positive lateral = right ear (+1), negative lateral = left ear (-1)
        const pan = Math.max(-0.95, Math.min(0.95, lateral / horizLen));

        const cutoffHz = Math.max(320, Math.min(8000, 4800 / (1 + dist * 0.06)));

        return { gain, pan, cutoffHz };
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.4, this.ctx.currentTime);
        }
        return this.muted;
    }

    createNoiseBuffer(duration) {
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    attachSpatialNode(sourceNode, mix) {
        const now = this.ctx.currentTime;
        const distFilter = this.ctx.createBiquadFilter();
        distFilter.type = 'lowpass';
        distFilter.frequency.setValueAtTime(mix.cutoffHz, now);

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(Math.max(0.0001, mix.gain), now);

        sourceNode.connect(distFilter);
        distFilter.connect(gainNode);

        if (this.ctx.createStereoPanner) {
            const panner = this.ctx.createStereoPanner();
            panner.pan.setValueAtTime(mix.pan, now);
            gainNode.connect(panner);
            panner.connect(this.masterGain);
        } else {
            gainNode.connect(this.masterGain);
        }

        return gainNode;
    }

    playGunshot(weaponKey, sourcePos = null) {
        if (!this.initialized || this.muted) return;
        const mix = sourcePos
            ? this.computeSpatialMix(sourcePos, 16, 175)
            : { gain: 1, pan: 0, cutoffHz: 5200 };
        if (mix.gain <= 0.005) return;

        const now = this.ctx.currentTime;
        const dur = weaponKey === 'rifle' ? 0.36 : weaponKey === 'shotgun' ? 0.30 : 0.15;

        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer(dur);

        const band = this.ctx.createBiquadFilter();
        band.type = 'bandpass';
        if (weaponKey === 'rifle') {
            band.frequency.setValueAtTime(1150, now);
            band.Q.value = 0.8;
        } else if (weaponKey === 'shotgun') {
            band.frequency.setValueAtTime(680, now);
            band.Q.value = 0.6;
        } else if (weaponKey === 'smg') {
            band.frequency.setValueAtTime(1850, now);
            band.Q.value = 1.2;
        } else {
            band.frequency.setValueAtTime(1450, now);
            band.Q.value = 1.0;
        }

        const env = this.ctx.createGain();
        const peak = (weaponKey === 'smg' ? 0.45 : 0.7) * mix.gain;
        env.gain.setValueAtTime(Math.max(0.0001, peak), now);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        noise.connect(band);
        band.connect(env);
        this.attachSpatialNode(env, mix);

        noise.start(now);
        noise.stop(now + dur);

        const punch = this.ctx.createOscillator();
        punch.type = 'sine';
        const startFreq = weaponKey === 'rifle' ? 190 : weaponKey === 'shotgun' ? 150 : 220;
        punch.frequency.setValueAtTime(startFreq, now);
        punch.frequency.exponentialRampToValueAtTime(38, now + dur * 0.7);

        const pGain = this.ctx.createGain();
        pGain.gain.setValueAtTime(Math.max(0.0001, 0.58 * mix.gain), now);
        pGain.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.75);

        punch.connect(pGain);
        this.attachSpatialNode(pGain, mix);

        punch.start(now);
        punch.stop(now + dur * 0.75);
    }

    playReload() {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;

        [0, 0.22].forEach((offset, idx) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'square';
            osc.frequency.setValueAtTime(idx === 0 ? 420 : 660, now + offset);
            osc.frequency.exponentialRampToValueAtTime(160, now + offset + 0.06);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.22, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);

            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + offset);
            osc.stop(now + offset + 0.07);
        });
    }

    playDoorToggle(isOpen, sourcePos = null) {
        if (!this.initialized || this.muted) return;
        const mix = sourcePos
            ? this.computeSpatialMix(sourcePos, 6, 35)
            : { gain: 1, pan: 0, cutoffHz: 3200 };
        if (mix.gain <= 0.005) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(isOpen ? 190 : 260, now);
        osc.frequency.linearRampToValueAtTime(isOpen ? 290 : 150, now + 0.14);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(Math.max(0.0001, 0.28 * mix.gain), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

        osc.connect(gain);
        this.attachSpatialNode(gain, mix);

        osc.start(now);
        osc.stop(now + 0.16);
    }

    playFootstep(sprinting = false, sourcePos = null) {
        if (!this.initialized || this.muted) return;
        const mix = sourcePos
            ? this.computeSpatialMix(sourcePos, 5, 28)
            : { gain: 1, pan: 0, cutoffHz: 2400 };
        if (mix.gain <= 0.005) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(sprinting ? 125 : 95, now);
        osc.frequency.exponentialRampToValueAtTime(35, now + 0.05);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(Math.max(0.0001, (sprinting ? 0.15 : 0.09) * mix.gain), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

        osc.connect(gain);
        this.attachSpatialNode(gain, mix);

        osc.start(now);
        osc.stop(now + 0.06);
    }

    updateContinuous(timeSec, speed, inVehicle, wantedStars, nearestVehicle = null, nearestPolicePos = null) {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        const safeSpeed = Number.isFinite(speed) ? speed : 0;

        if (inVehicle) {
            const targetFreq = 52 + Math.abs(safeSpeed) * 3.4;
            this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
            this.engineGain.gain.setTargetAtTime(0.24, now, 0.08);
            if (this.enginePanner) this.enginePanner.pan.setTargetAtTime(0, now, 0.08);
        } else if (nearestVehicle) {
            const vPos = nearestVehicle.position || nearestVehicle;
            const mix = this.computeSpatialMix(vPos, 10, 85);
            const vSpeed = Number.isFinite(nearestVehicle.speed) ? nearestVehicle.speed : 0;
            this.engineOsc.frequency.setTargetAtTime(48 + Math.abs(vSpeed) * 2.8, now, 0.08);
            this.engineGain.gain.setTargetAtTime(0.18 * mix.gain, now, 0.08);
            if (this.enginePanner) this.enginePanner.pan.setTargetAtTime(mix.pan, now, 0.08);
        } else {
            this.engineGain.gain.setTargetAtTime(0.0, now, 0.08);
        }

        if (wantedStars > 0) {
            const mix = nearestPolicePos
                ? this.computeSpatialMix(nearestPolicePos, 18, 150)
                : { gain: 0.6, pan: 0 };
            const sirenPitch = 620 + Math.sin(timeSec * 7.5) * 240;
            this.sirenOsc.frequency.setTargetAtTime(sirenPitch, now, 0.05);
            this.sirenGain.gain.setTargetAtTime(0.18 * mix.gain, now, 0.1);
            if (this.sirenPanner) this.sirenPanner.pan.setTargetAtTime(mix.pan, now, 0.08);
        } else {
            this.sirenGain.gain.setTargetAtTime(0.0, now, 0.1);
        }
    }
}