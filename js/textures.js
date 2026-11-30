import * as THREE from 'three';

export class TextureGenerator {
    static createAsphaltTextures() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#222732';
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 20000; i++) {
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            const v = 28 + Math.floor(Math.random() * 30);
            ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
            ctx.fillRect(x, y, 2, 2);
        }

        const map = new THREE.CanvasTexture(canvas);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(36, 36);
        map.colorSpace = THREE.SRGBColorSpace;

        const bumpCanvas = document.createElement('canvas');
        bumpCanvas.width = 256;
        bumpCanvas.height = 256;
        const bCtx = bumpCanvas.getContext('2d');
        bCtx.fillStyle = '#808080';
        bCtx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 10000; i++) {
            const g = Math.floor(Math.random() * 255);
            bCtx.fillStyle = `rgb(${g},${g},${g})`;
            bCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
        const bumpMap = new THREE.CanvasTexture(bumpCanvas);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(36, 36);

        return { map, bumpMap };
    }

    static createBrushedMetalTextures(baseHex = '#94a3b8', accentHex = '#cbd5e1') {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 256, 256);

        for (let i = 0; i < 3500; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const len = 18 + Math.random() * 50;
            ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.09)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x, y + len);
            ctx.stroke();
        }

        // Architectural trim seams
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, 240, 240);
        ctx.beginPath();
        ctx.moveTo(128, 8);
        ctx.lineTo(128, 248);
        ctx.stroke();

        const map = new THREE.CanvasTexture(canvas);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.colorSpace = THREE.SRGBColorSpace;

        const bumpMap = new THREE.CanvasTexture(canvas);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;

        return { map, bumpMap };
    }

    static createDiamondPlateTextures() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 256, 256);

        ctx.fillStyle = '#64748b';
        const step = 16;
        for (let y = 0; y < 256; y += step) {
            for (let x = 0; x < 256; x += step) {
                ctx.save();
                ctx.translate(x + step / 2, y + step / 2);
                ctx.rotate(((x + y) / step) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
                ctx.fillRect(-5, -1.5, 10, 3);
                ctx.restore();
            }
        }

        const map = new THREE.CanvasTexture(canvas);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(3, 3);
        map.colorSpace = THREE.SRGBColorSpace;

        const bumpMap = new THREE.CanvasTexture(canvas);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(3, 3);

        return { map, bumpMap };
    }

    static createBuildingTextures(baseHex = '#f5ebe0', accentHex = '#38bdf8', zone = 'commercial') {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 512, 512);

        if (zone === 'house' || zone === 'residential') {
            const planks = zone === 'house' ? 20 : 28;
            const ph = 512 / planks;
            for (let p = 0; p < planks; p++) {
                const y = p * ph;
                ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.09)';
                ctx.fillRect(0, y, 512, ph * 0.45);
                ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(0, y + ph);
                ctx.lineTo(512, y + ph);
                ctx.stroke();
            }
        } else if (zone === 'skyscraper') {
            ctx.fillStyle = '#0b1120';
            ctx.fillRect(0, 0, 512, 512);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.lineWidth = 3;
            for (let gx = 0; gx <= 512; gx += 64) {
                ctx.beginPath();
                ctx.moveTo(gx, 0);
                ctx.lineTo(gx, 512);
                ctx.stroke();
            }
            for (let gy = 0; gy <= 512; gy += 32) {
                ctx.beginPath();
                ctx.moveTo(0, gy);
                ctx.lineTo(512, gy);
                ctx.stroke();
            }
        } else {
            for (let i = 0; i < 6000; i++) {
                ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.045)';
                ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 2);
            }
        }

        const cols = zone === 'skyscraper' ? 8 : zone === 'house' ? 2 : zone === 'residential' ? 3 : 4;
        const rows = zone === 'skyscraper' ? 16 : zone === 'house' ? 2 : zone === 'residential' ? 5 : 6;
        const padX = zone === 'skyscraper' ? 8 : zone === 'house' ? 42 : 22;
        const padY = zone === 'skyscraper' ? 6 : zone === 'house' ? 38 : 16;
        const cellW = 512 / cols;
        const cellH = 512 / rows;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const wx = c * cellW + padX;
                const wy = r * cellH + padY;
                const ww = Math.max(12, cellW - padX * 2);
                const wh = Math.max(12, cellH - padY * 2);

                const lit = Math.random() > (zone === 'skyscraper' ? 0.38 : 0.32);
                const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
                if (lit) {
                    if (zone === 'house' || zone === 'residential') {
                        grad.addColorStop(0, '#fef3c7');
                        grad.addColorStop(0.55, '#fbbf24');
                        grad.addColorStop(1, '#b45309');
                    } else {
                        grad.addColorStop(0, '#bae6fd');
                        grad.addColorStop(0.5, '#38bdf8');
                        grad.addColorStop(1, '#1e3a8a');
                    }
                } else {
                    grad.addColorStop(0, '#0f172a');
                    grad.addColorStop(1, '#1e293b');
                }

                ctx.fillStyle = grad;
                ctx.fillRect(wx, wy, ww, wh);

                if (zone === 'house') {
                    ctx.fillStyle = accentHex;
                    ctx.fillRect(wx - 12, wy, 10, wh);
                    ctx.fillRect(wx + ww + 2, wy, 10, wh);
                }

                ctx.strokeStyle = zone === 'skyscraper' ? '#475569' : accentHex;
                ctx.lineWidth = zone === 'skyscraper' ? 2 : 3;
                ctx.strokeRect(wx, wy, ww, wh);

                ctx.fillStyle = 'rgba(255,255,255,0.22)';
                ctx.beginPath();
                ctx.moveTo(wx + 2, wy + wh - 2);
                ctx.lineTo(wx + ww - 3, wy + 2);
                ctx.lineTo(wx + ww - 1, wy + 2);
                ctx.lineTo(wx + 5, wy + wh - 2);
                ctx.closePath();
                ctx.fill();
            }
        }

        const map = new THREE.CanvasTexture(canvas);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(1, zone === 'skyscraper' ? 4 : zone === 'house' ? 1 : 2);
        map.colorSpace = THREE.SRGBColorSpace;

        const bumpMap = new THREE.CanvasTexture(canvas);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(1, zone === 'skyscraper' ? 4 : zone === 'house' ? 1 : 2);

        return { map, bumpMap };
    }

    static createInteriorFloorTextures(primaryHex = '#6b4423', secondaryHex = '#4a2e16') {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = primaryHex;
        ctx.fillRect(0, 0, 512, 512);

        const planks = 16;
        const plankH = 512 / planks;
        for (let r = 0; r < planks; r++) {
            const y = r * plankH;
            ctx.fillStyle = r % 2 === 0 ? primaryHex : secondaryHex;
            ctx.fillRect(0, y, 512, plankH);

            ctx.strokeStyle = 'rgba(15, 10, 5, 0.25)';
            ctx.lineWidth = 1;
            for (let g = 0; g < 6; g++) {
                const gy = y + 3 + Math.random() * (plankH - 6);
                ctx.beginPath();
                ctx.moveTo(0, gy);
                ctx.bezierCurveTo(170, gy - 2, 340, gy + 2, 512, gy);
                ctx.stroke();
            }

            ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(512, y);
            ctx.stroke();

            const jointX = ((r * 137) % 420) + 46;
            ctx.beginPath();
            ctx.moveTo(jointX, y);
            ctx.lineTo(jointX, y + plankH);
            ctx.stroke();
        }

        const map = new THREE.CanvasTexture(canvas);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(3, 3);
        map.colorSpace = THREE.SRGBColorSpace;

        const bumpMap = new THREE.CanvasTexture(canvas);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(3, 3);

        return { map, bumpMap };
    }

    static createInteriorWallTextures(upperHex = '#e7dfd3', dadoHex = '#334155', trimHex = '#cbd5e1') {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = upperHex;
        ctx.fillRect(0, 0, 512, 330);

        for (let i = 0; i < 4000; i++) {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.035)';
            ctx.fillRect(Math.random() * 512, Math.random() * 330, 2, 2);
        }

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(185, 70, 142, 185);
        const artGrad = ctx.createLinearGradient(195, 80, 317, 245);
        artGrad.addColorStop(0, '#f59e0b');
        artGrad.addColorStop(0.5, '#0284c7');
        artGrad.addColorStop(1, '#1e293b');
        ctx.fillStyle = artGrad;
        ctx.fillRect(195, 80, 122, 165);

        ctx.fillStyle = trimHex;
        ctx.fillRect(0, 326, 512, 14);

        ctx.fillStyle = dadoHex;
        ctx.fillRect(0, 340, 512, 172);

        const panels = 4;
        const pw = 512 / panels;
        ctx.strokeStyle = trimHex;
        ctx.lineWidth = 3;
        for (let i = 0; i < panels; i++) {
            ctx.strokeRect(i * pw + 14, 356, pw - 28, 136);
        }

        const map = new THREE.CanvasTexture(canvas);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(2, 1);
        map.colorSpace = THREE.SRGBColorSpace;

        const bumpMap = new THREE.CanvasTexture(canvas);
        bumpMap.wrapS = THREE.RepeatWrapping;
        bumpMap.wrapT = THREE.RepeatWrapping;
        bumpMap.repeat.set(2, 1);

        return { map, bumpMap };
    }

    static createCeilingTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, 0, 256, 256);

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        for (let x = 0; x <= 256; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 256);
            ctx.stroke();
        }
        for (let y = 0; y <= 256; y += 64) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(256, y);
            ctx.stroke();
        }

        const map = new THREE.CanvasTexture(canvas);
        map.wrapS = THREE.RepeatWrapping;
        map.wrapT = THREE.RepeatWrapping;
        map.repeat.set(4, 4);
        map.colorSpace = THREE.SRGBColorSpace;
        return map;
    }

    static createRugTexture(mainHex = '#9f1239', borderHex = '#fbbf24') {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = mainHex;
        ctx.fillRect(0, 0, 256, 256);

        ctx.strokeStyle = borderHex;
        ctx.lineWidth = 10;
        ctx.strokeRect(14, 14, 228, 228);

        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 3;
        ctx.strokeRect(32, 32, 192, 192);

        for (let i = 0; i < 2000; i++) {
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }

        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        return map;
    }

    static createBillboardTexture(title, subtitle, bg1 = '#ff2a85', bg2 = '#3a0ca3') {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');

        const grad = ctx.createLinearGradient(0, 0, 512, 256);
        grad.addColorStop(0, bg1);
        grad.addColorStop(1, bg2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 256);

        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, 492, 236);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 52px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(title, 256, 102);

        ctx.fillStyle = '#ffbe0b';
        ctx.font = '700 24px sans-serif';
        ctx.fillText(subtitle, 256, 165);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    static createShadowBlobTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
        grad.addColorStop(0, 'rgba(0,0,0,0.65)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(canvas);
    }
}
