/* ================================================================
   player.js — Hole class (player + AI bots).
   Depends on: config.js, utils.js, audio.js, entities.js, world.js
               — all used inside method bodies (no top-level calls).
   ================================================================ */

'use strict';

class Hole {
    constructor(id, isPlayer, x, y, color, skin = 'classic') {
        this.id       = id;
        this.isPlayer = isPlayer;
        this.x = x; this.y = y;
        this.color = color;
        this.skin  = skin;

        this.score        = 0;
        this.objectsEaten = 0;
        this.carsEaten = 0;
        this.buildingsEaten = 0;
        this.bestCombo = 1.0;
        this.botsEliminated = 0;
        this.alive        = true;

        this.comboMultiplier = 1.0;
        this.comboTimer      = 0;

        this.buffs = { frenzy: 0, stun: 0 };
        this.resetSize();

        this.targetX    = x;
        this.targetY    = y;
        this.thinkTimer = 0;
        this.fallingProps = [];
    }

    resetSize() {
        this.radius = INITIAL_RADIUS;
        this.area   = Math.PI * this.radius * this.radius;
    }

    addMass(areaToAdd, baseScore, originX, originY) {
        if (!this.alive) return;

        if (areaToAdd < 0) {
            this.area   = Math.max(Math.PI * INITIAL_RADIUS * INITIAL_RADIUS, this.area + areaToAdd);
            this.radius = Math.sqrt(this.area / Math.PI);
            if (this.isPlayer && originX != null) {
                spawnFloatingText(originX, originY, '-Mass', '#ef4444', 1.5);
                playSound('hazard');
            }
            return;
        }

        this.comboMultiplier = Math.min(5.0, this.comboMultiplier + 0.1);
        this.bestCombo = Math.max(this.bestCombo, this.comboMultiplier);
        this.comboTimer      = 2000;
        if (this.isPlayer) updateQuest('comboKing', this.comboMultiplier, true);

        const scoreGained = Math.floor(baseScore * this.comboMultiplier);
        this.score += scoreGained;

        const growthMul = Math.max(0.1, Math.pow(INITIAL_RADIUS / this.radius, 1.2));
        this.area  += areaToAdd * growthMul;
        this.radius = Math.sqrt(this.area / Math.PI);
        this.objectsEaten++;

        if (this.isPlayer && originX != null) {
            const color = this.comboMultiplier >= 2 ? '#f59e0b' : '#a78bfa';
            spawnFloatingText(originX, originY, `+${scoreGained}`, color, this.comboMultiplier >= 3 ? 1.5 : 1);
            playSound('eat', this.radius);
        }
    }

    eat(prop) {
        prop.active = false;

        if (prop.type === 'barrel') {
            this.buffs.stun = 1000;
            this.addMass(prop.areaValue, 0, prop.x, prop.y);
            for (let i = 0; i < 10; i++) spawnParticle(prop.x, prop.y, '#ef4444', 2);
            return;
        }

        if (this.isPlayer && (prop.type === 'car' || prop.type === 'ped')) {
            this.carsEaten++;
            updateQuest('eatCars', 1);
        }
        if (this.isPlayer && (prop.type === 'house' || prop.type === 'skyscraper')) this.buildingsEaten++;

        this.addMass(prop.areaValue, prop.scoreValue, prop.x, prop.y);
        if (Math.random() > 0.5) spawnParticle(prop.x, prop.y, prop.color);

        this.fallingProps.push({
            prop: prop, progress: 0,
            startX: prop.x, startY: prop.y,
            rot: randomRange(-5, 5),
        });
    }

    applyPowerup(pType) {
        if (this.isPlayer) playSound('powerup');
        if (pType === 'frenzy') {
            this.buffs.frenzy = 5000;
            if (this.isPlayer) spawnAlert('FRENZY!', 'Double Speed');
        } else if (pType === 'magnet') {
            this.radius += 10; this.area = Math.PI * this.radius * this.radius;
            if (this.isPlayer) spawnAlert('MASS BUMP!', '+Size');
        } else if (pType === 'mega') {
            this.radius += 30; this.area = Math.PI * this.radius * this.radius;
            this.buffs.frenzy = 8000;
            if (this.isPlayer) spawnAlert('MEGA DROP!', 'Unstoppable!');
        }
    }

    update(dt) {
        if (!this.alive) return;

        if (this.comboTimer > 0) this.comboTimer -= dt;
        else this.comboMultiplier = 1.0;

        if (this.buffs.stun > 0) { this.buffs.stun -= dt; return; }
        if (this.buffs.frenzy > 0) this.buffs.frenzy -= dt;

        // Battle Royale zone damage
        if (matchSettings.mode === 'br') {
            const dSq = distSq(this.x, this.y, MAP_SIZE / 2, MAP_SIZE / 2);
            if (dSq > matchSettings.brRadius * matchSettings.brRadius) {
                this.addMass(-dt * 0.2, 0, null, null);
                if (this.isPlayer && Math.random() < 0.1) spawnParticle(this.x, this.y, '#ef4444');
            }
        }

        // Movement
        const baseSpeed    = Math.max(36, 360 / Math.pow(this.radius, 0.5));
        const speedMul     = this.buffs.frenzy > 0 ? 2 : 1;
        // At large mass the camera zooms out. Compensating the player's
        // world speed keeps thumb travel readable in screen space, while the
        // cap prevents extreme late-game movement.
        const zoomCompensation = this.isPlayer
            ? Math.min(MAX_ZOOM_SPEED_COMPENSATION, 1 / Math.max(zoom, 0.4))
            : 1;
        const moveDist     = (baseSpeed * speedMul * zoomCompensation * dt) / 1000;

        if (this.isPlayer) {
            let mx = jx, my = jy;
            const mag = Math.sqrt(jx * jx + jy * jy);
            if (mag > 1) { mx /= mag; my /= mag; }
            this.x += mx * moveDist * MOBILE_MOVE_MULTIPLIER;
            this.y += my * moveDist * MOBILE_MOVE_MULTIPLIER;
        } else {
            this.updateAI(dt);
            const dx = this.targetX - this.x;
            const dy = this.targetY - this.y;
            const d  = Math.sqrt(dx * dx + dy * dy);
            if (d > 2) {
                const actual = Math.min(moveDist, d);
                this.x += (dx / d) * actual;
                this.y += (dy / d) * actual;
            }
        }

        // World bounds
        this.x = Math.max(this.radius, Math.min(MAP_SIZE - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(MAP_SIZE - this.radius, this.y));

        // Update falling-prop animations
        for (let i = this.fallingProps.length - 1; i >= 0; i--) {
            this.fallingProps[i].progress += dt / 250;
            if (this.fallingProps[i].progress >= 1) this.fallingProps.splice(i, 1);
        }

        this.checkCollisions();
    }

    updateAI(dt) {
        this.thinkTimer -= dt;
        if (this.thinkTimer > 0) return;
        this.thinkTimer = randomRange(200, 500);

        // BR: flee to safe zone
        if (matchSettings.mode === 'br') {
            const dSqC = distSq(this.x, this.y, MAP_SIZE / 2, MAP_SIZE / 2);
            if (dSqC > (matchSettings.brRadius - 200) ** 2) {
                this.targetX = MAP_SIZE / 2; this.targetY = MAP_SIZE / 2;
                return;
            }
        }

        // Flee bigger holes
        let biggerHole = null, minDSq = Infinity;
        for (const o of holes) {
            if (o === this || !o.alive) continue;
            if (o.radius > this.radius * 1.1) {
                const dSq = distSq(this.x, this.y, o.x, o.y);
                if (dSq < (o.radius * 4) ** 2 && dSq < minDSq) { minDSq = dSq; biggerHole = o; }
            }
        }
        if (biggerHole) {
            this.targetX = this.x + (this.x - biggerHole.x);
            this.targetY = this.y + (this.y - biggerHole.y);
            return;
        }

        // Seek best nearby edible prop via spatial hash
        let bestTarget = null, bestScore = -Infinity;
        const cx  = Math.floor(this.x / CHUNK_SIZE);
        const cy  = Math.floor(this.y / CHUNK_SIZE);
        const sr  = Math.ceil(this.radius * 4 / CHUNK_SIZE);

        for (let qx = cx - sr; qx <= cx + sr; qx++) {
            for (let qy = cy - sr; qy <= cy + sr; qy++) {
                const chunk = spatialHash[qx + ',' + qy];
                if (!chunk) continue;
                for (const prop of chunk) {
                    if (!prop.active || prop.type === 'barrel') continue;
                    if (this.radius > prop.eatRadius) {
                        const dSq   = distSq(this.x, this.y, prop.x, prop.y);
                        const score = prop.areaValue / (dSq + 1);
                        if (score > bestScore) { bestScore = score; bestTarget = prop; }
                    }
                }
            }
        }

        // Also chase nearby powerups
        for (const p of powerups) {
            if (p.active && distSq(this.x, this.y, p.x, p.y) < (this.radius * 5) ** 2) {
                bestTarget = p; break;
            }
        }

        if (bestTarget) { this.targetX = bestTarget.x; this.targetY = bestTarget.y; }
        else { this.targetX = this.x + randomRange(-300, 300); this.targetY = this.y + randomRange(-300, 300); }
    }

    checkCollisions() {
        // --- Static props (spatial hash) ---
        const cx  = Math.floor(this.x / CHUNK_SIZE);
        const cy  = Math.floor(this.y / CHUNK_SIZE);
        const sr  = Math.ceil((this.radius + 50) / CHUNK_SIZE);

        for (let qx = cx - sr; qx <= cx + sr; qx++) {
            for (let qy = cy - sr; qy <= cy + sr; qy++) {
                const chunk = spatialHash[qx + ',' + qy];
                if (!chunk) continue;
                for (const prop of chunk) {
                    if (prop.active && this.radius > prop.eatRadius &&
                        distSq(this.x, this.y, prop.x, prop.y) < this.radius * this.radius) {
                        this.eat(prop);
                    }
                }
            }
        }

        // --- Moving entities (dynamic spatial hash — O(nearby) instead of O(300)) ---
        // FIX: Original code did a flat scan of all 300 movingEntities for
        // every hole — O(holes × 300) = ~3000 distance checks per frame.
        // Now uses movingSpatialHash rebuilt each physics tick.
        for (let qx = cx - sr; qx <= cx + sr; qx++) {
            for (let qy = cy - sr; qy <= cy + sr; qy++) {
                const chunk = movingSpatialHash[qx + ',' + qy];
                if (!chunk) continue;
                for (const e of chunk) {
                    if (e.active && this.radius > e.eatRadius &&
                        distSq(this.x, this.y, e.x, e.y) < this.radius * this.radius) {
                        this.eat(e);
                    }
                }
            }
        }

        // --- Powerups ---
        for (const p of powerups) {
            if (p.active && distSq(this.x, this.y, p.x, p.y) < this.radius * this.radius) {
                p.active = false;
                this.applyPowerup(p.pType);
            }
        }

        // --- Dynamic Train ---
        if (dynamicTrain && dynamicTrain.active) {
            let hit = false;
            if (dynamicTrain.vx !== 0 && Math.abs(this.y - dynamicTrain.y) < dynamicTrain.width / 2 + this.radius) hit = true;
            if (dynamicTrain.vy !== 0 && Math.abs(this.x - dynamicTrain.x) < dynamicTrain.width / 2 + this.radius) hit = true;

            if (hit) {
                let inBounds = false;
                if (dynamicTrain.vx > 0 && this.x > dynamicTrain.x - dynamicTrain.length && this.x < dynamicTrain.x) inBounds = true;
                if (dynamicTrain.vx < 0 && this.x < dynamicTrain.x + dynamicTrain.length && this.x > dynamicTrain.x) inBounds = true;
                if (dynamicTrain.vy > 0 && this.y > dynamicTrain.y - dynamicTrain.length && this.y < dynamicTrain.y) inBounds = true;
                if (dynamicTrain.vy < 0 && this.y < dynamicTrain.y + dynamicTrain.length && this.y > dynamicTrain.y) inBounds = true;

                if (inBounds) {
                    if (this.radius >= dynamicTrain.eatRadius) {
                        dynamicTrain.active = false;
                        this.addMass(dynamicTrain.areaValue, dynamicTrain.scoreValue, dynamicTrain.x, dynamicTrain.y);
                        if (this.isPlayer) updateQuest('eatTrain', 1);
                        for (let i = 0; i < 30; i++) spawnParticle(this.x, this.y, '#ef4444', 5);
                    } else if (this.buffs.stun <= 0) {
                        this.buffs.stun = 2000;
                        this.addMass(-300, 0, this.x, this.y);
                        if (this.isPlayer) spawnAlert('TRAIN WRECK!', 'Mass Lost!');
                    }
                }
            }
        }

        // --- Hole vs Hole ---
        for (const o of holes) {
            if (o === this || !o.alive) continue;
            if (this.radius > o.radius * 1.1 &&
                distSq(this.x, this.y, o.x, o.y) < this.radius * this.radius) {
                this.addMass(o.area * 0.5, o.score * 0.5, o.x, o.y);
                if (matchSettings.mode === 'br') {
                    o.alive = false;
                    if (this.isPlayer) {
                        spawnFloatingText(o.x, o.y, 'ELIMINATED', '#ef4444', 2);
                        playerKills++;
                        this.botsEliminated++;
                        document.getElementById('killCountText').innerText = playerKills;
                    }
                } else {
                    o.resetSize(); o.score = 0;
                    o.x = randomRange(100, MAP_SIZE - 100);
                    o.y = randomRange(100, MAP_SIZE - 100);
                    o.targetX = o.x; o.targetY = o.y;
                }
            }
        }
    }

    render(ctx) {
        if (!this.alive) return;
        const useShadows = TIER_SETTINGS[PERF_TIER].shadows;

        // Falling prop animations
        for (const f of this.fallingProps) {
            ctx.save();
            const cx = f.startX + (this.x - f.startX) * f.progress;
            const cy = f.startY + (this.y - f.startY) * f.progress;
            ctx.translate(cx, cy);
            const sc = 1 - f.progress; ctx.scale(sc, sc);
            ctx.rotate(f.progress * f.rot);
            f.prop.x = 0; f.prop.y = 0; f.prop.active = true;
            f.prop.render(ctx);
            f.prop.active = false;
            ctx.restore();
        }

        ctx.save();
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);

        switch (this.skin) {
            case 'fire':
                ctx.fillStyle = '#450a0a'; ctx.fill();
                {
                    const g = ctx.createRadialGradient(this.x, this.y, this.radius * 0.4, this.x, this.y, this.radius);
                    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(239,68,68,0.8)');
                    ctx.fillStyle = g; ctx.fill();
                }
                ctx.strokeStyle = '#f97316'; ctx.lineWidth = this.radius * 0.2;
                if (useShadows) { ctx.shadowColor = 'red'; ctx.shadowBlur = 20; }
                ctx.stroke();
                break;

            case 'galaxy':
                ctx.fillStyle = '#1e1b4b'; ctx.fill();
                {
                    const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.radius);
                    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(139,92,246,0.6)');
                    ctx.fillStyle = g; ctx.fill();
                }
                ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = this.radius * 0.15;
                if (useShadows) { ctx.shadowColor = 'blue'; ctx.shadowBlur = 15; }
                ctx.stroke();
                ctx.fillStyle = 'white';
                ctx.beginPath(); ctx.arc(this.x - this.radius * 0.3, this.y + this.radius * 0.2, 1, 0, 6); ctx.fill();
                ctx.beginPath(); ctx.arc(this.x + this.radius * 0.2, this.y - this.radius * 0.4, 1.5, 0, 6); ctx.fill();
                break;

            case 'rainbow':
                {
                    const hue = (Date.now() / 10 + this.id * 50) % 360;
                    ctx.fillStyle = '#000'; ctx.fill();
                    const g = ctx.createRadialGradient(this.x, this.y, this.radius * 0.6, this.x, this.y, this.radius);
                    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(20,20,20,0.8)');
                    ctx.fillStyle = g; ctx.fill();
                    ctx.strokeStyle = `hsl(${hue},100%,50%)`;
                    ctx.lineWidth = Math.max(4, this.radius * 0.15);
                    if (useShadows) { ctx.shadowColor = `hsl(${hue},100%,50%)`; ctx.shadowBlur = 20; }
                    ctx.stroke();
                }
                break;

            case 'monster':
                ctx.fillStyle = '#1a0505'; ctx.fill();
                {
                    const rot = Date.now() / 1000 * (this.id % 2 === 0 ? 1 : -1);
                    ctx.fillStyle = '#fff';
                    for (let i = 0; i < 16; i++) {
                        const a = (i / 16) * Math.PI * 2 + rot;
                        const ri = this.radius * 0.55, ro = this.radius * 0.95;
                        ctx.beginPath();
                        ctx.moveTo(this.x + Math.cos(a - 0.15) * ro, this.y + Math.sin(a - 0.15) * ro);
                        ctx.lineTo(this.x + Math.cos(a + 0.15) * ro, this.y + Math.sin(a + 0.15) * ro);
                        ctx.lineTo(this.x + Math.cos(a) * ri,        this.y + Math.sin(a) * ri);
                        ctx.fill();
                    }
                }
                ctx.strokeStyle = '#dc2626'; ctx.lineWidth = this.radius * 0.15;
                if (useShadows) { ctx.shadowColor = '#dc2626'; ctx.shadowBlur = 15; }
                ctx.stroke();
                break;

            case 'donut':
                ctx.fillStyle = '#000'; ctx.fill();
                ctx.lineWidth   = this.radius * 0.4;
                ctx.strokeStyle = '#f472b6';
                ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 5;
                ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 2;
                ctx.stroke();
                ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
                ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
                ctx.lineWidth = Math.max(2, this.radius * 0.06);
                ctx.lineCap   = 'round';
                for (let i = 0; i < 8; i++) {
                    const a  = ((this.id * 13 + i * 47) % 100) / 100 * Math.PI * 2;
                    const d  = this.radius * 0.8;
                    const sx = this.x + Math.cos(a) * d;
                    const sy = this.y + Math.sin(a) * d;
                    ctx.strokeStyle = ['#38bdf8','#facc15','#ffffff','#4ade80'][i % 4];
                    ctx.beginPath();
                    ctx.moveTo(sx, sy);
                    ctx.lineTo(sx + Math.cos(a + 1) * this.radius * 0.2, sy + Math.sin(a + 1) * this.radius * 0.2);
                    ctx.stroke();
                }
                break;

            default: // classic
                ctx.fillStyle = '#000'; ctx.fill();
                {
                    const g = ctx.createRadialGradient(this.x, this.y, this.radius * 0.6, this.x, this.y, this.radius);
                    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(20,20,20,0.8)');
                    ctx.fillStyle = g; ctx.fill();
                }
                ctx.lineWidth   = Math.max(3, this.radius * 0.1);
                ctx.strokeStyle = this.color;
                if (useShadows && this.isPlayer) { ctx.shadowColor = this.color; ctx.shadowBlur = 15; }
                ctx.stroke();
                break;
        }

        ctx.restore();

        // Bot name label
        if (!this.isPlayer) {
            ctx.fillStyle = 'white';
            ctx.font      = `bold ${Math.max(12, this.radius * 0.4)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(`Bot ${this.id}`, this.x, this.y - this.radius - 10);
        }
    }
}
