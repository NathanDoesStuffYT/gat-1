export const CONFIG = {
    WORLD: {
        SIZE: 400,
        PERIMETER_HALF: 196,
        OUTER_TERRAIN_SIZE: 2400,
        BLOCK_SIZE: 50,
        ROAD_WIDTH: 16,
        GRAVITY: 28,
        DOOR_INTERACT_DIST: 3.4,
        FLOOR_HEIGHT: 4.2,
        FLOORS_PER_BUILDING: 3
    },
    PLAYER: {
        EYE_HEIGHT: 1.75,
        WALK_SPEED: 9,
        SPRINT_SPEED: 16,
        JUMP_FORCE: 10,
        RADIUS: 0.6,
        MAX_HEALTH: 100,
        MAX_ARMOR: 100
    },
    WEAPONS: {
        pistol: {
            id: 'pistol',
            name: '9MM PISTOL',
            magSize: 12,
            reserveAmmo: 96,
            reloadTime: 1.1,
            fireCooldown: 0.2,
            damage: 35,
            pellets: 1,
            spread: 0.006,
            auto: false,
            zoomFov: 52,
            color: 0x334155
        },
        smg: {
            id: 'smg',
            name: 'FULL-AUTO SMG',
            magSize: 32,
            reserveAmmo: 160,
            reloadTime: 1.35,
            fireCooldown: 0.085,
            damage: 19,
            pellets: 1,
            spread: 0.026,
            auto: true,
            zoomFov: 48,
            color: 0x0ea5e9
        },
        shotgun: {
            id: 'shotgun',
            name: 'PUMP SHOTGUN',
            magSize: 8,
            reserveAmmo: 40,
            reloadTime: 1.65,
            fireCooldown: 0.65,
            damage: 24,
            pellets: 6,
            spread: 0.065,
            auto: false,
            zoomFov: 56,
            color: 0xf97316
        },
        rifle: {
            id: 'rifle',
            name: 'SCOPED RIFLE',
            magSize: 6,
            reserveAmmo: 30,
            reloadTime: 1.8,
            fireCooldown: 0.72,
            damage: 85,
            pellets: 1,
            spread: 0.001,
            auto: false,
            zoomFov: 24,
            color: 0x10b981
        }
    },
    VEHICLE: {
        MAX_SPEED: 38,
        REVERSE_SPEED: 14,
        ACCELERATION: 22,
        FRICTION: 8,
        TURN_SPEED: 2.2,
        ENTER_DISTANCE: 4.5,
        INITIAL_CARS: 12,
        INITIAL_POLICE: 4
    },
    ENTITIES: {
        CIVILIAN_COUNT: 75,
        RIVAL_COUNT: 14
    },
    WANTED: {
        DECAY_TIME: 15,
        MAX_STARS: 5
    }
};