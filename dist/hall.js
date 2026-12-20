import { paintBoard, paintEndSign, paintPlaque, paintSheet, paintSign } from './paint';
// The layout, in metres. The hall runs from the entrance (z = FRONT) away from the visitor, and every
// bay holds one room on each side.
export const HALL = 3.75; // half the width of the hall
const DEPTH = 9; // how far a room reaches out from the hall
const BAY = 8; // how long a room is along the hall
const HEIGHT = 5.6;
const DOOR = 2.4;
const DOOR_HEIGHT = 2.9;
export const FRONT = 7;
export const RADIUS = 0.25;
export const USE_DISTANCE = 1.6;
const TABLE_DEPTH = 3.4;
const LECTERN_DEPTH = 7.4;
export function buildHall(THREE, scene, options, theme) {
    const root = new THREE.Group();
    scene.add(root);
    const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
    const stone = lambert(theme.stone);
    const marble = lambert(theme.marble);
    const frieze = lambert(theme.primary);
    const ceilingMaterial = lambert(theme.ceiling);
    const lampMaterial = new THREE.MeshBasicMaterial({ color: theme.lamp });
    const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
    /** A box from its size and centre. */
    const box = (w, h, d, material, x, y, z, parent = root) => {
        const mesh = new THREE.Mesh(boxGeometry, material);
        mesh.scale.set(w, h, d);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    };
    /** A plane with a canvas drawn on it; `repaint` draws it again, for new texts. */
    const label = (width, height, pixelsWide, paint) => {
        const canvas = document.createElement('canvas');
        canvas.width = pixelsWide;
        canvas.height = Math.round((pixelsWide * height) / width);
        const context = canvas.getContext('2d');
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 4;
        paint(context, canvas.width, canvas.height);
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
        return {
            mesh,
            repaint(next) {
                context.clearRect(0, 0, canvas.width, canvas.height);
                next(context, canvas.width, canvas.height);
                texture.needsUpdate = true;
            },
        };
    };
    /** Floor tiles, drawn once; `repeatX` and `repeatY` are the tiles across and along. */
    const floorMaterial = (repeatX, repeatY, tint) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const context = canvas.getContext('2d');
        context.fillStyle = tint;
        context.fillRect(0, 0, 128, 128);
        context.strokeStyle = 'rgba(120,130,150,0.35)';
        context.lineWidth = 2;
        context.strokeRect(1, 1, 126, 126);
        context.strokeStyle = 'rgba(140,150,170,0.18)';
        context.lineWidth = 1;
        for (let i = 0; i < 5; i++) {
            context.beginPath();
            context.moveTo(Math.random() * 128, 0);
            context.bezierCurveTo(Math.random() * 128, 40, Math.random() * 128, 80, Math.random() * 128, 128);
            context.stroke();
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeatX, repeatY);
        return new THREE.MeshLambertMaterial({ map: texture });
    };
    const floorPlane = (material, w, d, x, z, y = 0) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, y, z);
        root.add(mesh);
    };
    const ceilingPlane = (w, d, x, z) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilingMaterial);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(x, HEIGHT, z);
        root.add(mesh);
    };
    const rows = Math.ceil(options.rooms.length / 2);
    const hallEnd = -rows * BAY;
    const hallLength = FRONT - hallEnd;
    const walkable = [{ x0: -HALL, x1: HALL, z0: hallEnd, z1: FRONT }];
    const obstacles = [];
    // ---------- lights
    scene.add(new THREE.HemisphereLight(theme.light.sky, theme.light.ground, 1.25), new THREE.AmbientLight(0xffffff, 0.35));
    const sun = new THREE.DirectionalLight(theme.light.sun, 1.1);
    sun.position.set(3, 8, 5);
    const fill = new THREE.DirectionalLight(theme.light.fill, 0.7);
    fill.position.set(-3, 6, -5);
    scene.add(sun, fill);
    // ---------- the hall: floor, ceiling, a runner and the frieze
    floorPlane(floorMaterial(HALL, hallLength / 2, theme.floor.hall), HALL * 2, hallLength, 0, (FRONT + hallEnd) / 2);
    floorPlane(lambert(theme.primary), 1.1, hallLength, 0, (FRONT + hallEnd) / 2, 0.01);
    ceilingPlane(HALL * 2, hallLength, 0, (FRONT + hallEnd) / 2);
    box(HALL * 2, 0.4, 0.06, frieze, 0, HEIGHT - 0.5, FRONT - 0.03);
    box(HALL * 2, 0.4, 0.06, frieze, 0, HEIGHT - 0.5, hallEnd + 0.03);
    box(HALL * 2 + 0.6, HEIGHT, 0.3, stone, 0, HEIGHT / 2, FRONT + 0.15);
    box(HALL * 2 + 0.6, HEIGHT, 0.3, stone, 0, HEIGHT / 2, hallEnd - 0.15);
    /** A wall along z at a fixed x, between two z values. */
    const wallZ = (x, za, zb, y0 = 0, y1 = HEIGHT) => box(0.3, y1 - y0, Math.abs(zb - za), stone, x, (y0 + y1) / 2, (za + zb) / 2);
    /** A wall along x at a fixed z, between two x values. */
    const wallX = (z, xa, xb) => box(Math.abs(xb - xa), HEIGHT, 0.3, stone, (xa + xb) / 2, HEIGHT / 2, z);
    // columns along the hall at the room boundaries
    const columnGeometry = new THREE.CylinderGeometry(0.28, 0.32, HEIGHT, 20);
    for (let row = 0; row <= rows; row++) {
        for (const side of [-1, 1]) {
            const column = new THREE.Mesh(columnGeometry, marble);
            column.position.set(side * (HALL - 0.45), HEIGHT / 2, -row * BAY);
            root.add(column);
            obstacles.push({ x: column.position.x, z: column.position.z, r: 0.3 });
        }
    }
    // ---------- the board on the entrance wall and the sign on the far wall
    const boardLabel = label(6.4, 3.2, 1536, paintBoard(theme, options.board));
    boardLabel.mesh.position.set(0, 2.9, FRONT - 0.02);
    boardLabel.mesh.rotation.y = Math.PI;
    root.add(boardLabel.mesh);
    const endSign = label(3, 3, 512, paintEndSign(theme));
    endSign.mesh.position.set(0, 2.9, hallEnd + 0.02);
    root.add(endSign.mesh);
    const spots = [];
    const roomRects = [];
    const signs = [];
    const solids = theme.solids?.(THREE) ?? [
        new THREE.TetrahedronGeometry(0.26),
        new THREE.OctahedronGeometry(0.26),
        new THREE.IcosahedronGeometry(0.25),
        new THREE.DodecahedronGeometry(0.25),
        new THREE.TorusKnotGeometry(0.17, 0.06, 64, 8),
        new THREE.BoxGeometry(0.3, 0.3, 0.3),
        new THREE.ConeGeometry(0.22, 0.4, 24),
        new THREE.TorusGeometry(0.19, 0.07, 12, 32),
        new THREE.SphereGeometry(0.22, 16, 12),
    ];
    const legGeometry = new THREE.CylinderGeometry(0.04, 0.04, 0.78, 8);
    options.rooms.forEach((entry, index) => {
        const side = index % 2 === 0 ? -1 : 1;
        const bay = Math.floor(index / 2);
        const zTop = -bay * BAY;
        const zBottom = zTop - BAY;
        const centre = (zTop + zBottom) / 2;
        const xDoor = side * HALL;
        const xBack = side * (HALL + DEPTH);
        const xMid = side * (HALL + DEPTH / 2);
        // walls: the door wall with a gap and a lintel, the back wall and the walls between rooms
        wallZ(xDoor, zTop, centre + DOOR / 2);
        wallZ(xDoor, centre - DOOR / 2, zBottom);
        wallZ(xDoor, centre + DOOR / 2, centre - DOOR / 2, DOOR_HEIGHT, HEIGHT);
        wallZ(xBack, zTop, zBottom);
        wallX(zTop, Math.min(xDoor, xBack), Math.max(xDoor, xBack));
        wallX(zBottom, Math.min(xDoor, xBack), Math.max(xDoor, xBack));
        box(0.08, 0.4, DOOR, frieze, xDoor - side * 0.02, DOOR_HEIGHT - 0.2, centre);
        // floor, a rug in the room's colour and the ceiling
        floorPlane(floorMaterial(DEPTH / 2, BAY / 2, theme.floor.room), DEPTH, BAY, xMid, centre);
        floorPlane(lambert(theme.rugs[index % theme.rugs.length]), DEPTH - 2.2, BAY - 1.6, xMid + side * 0.2, centre, 0.012);
        floorPlane(lambert(theme.rugInner), DEPTH - 2.6, BAY - 2, xMid + side * 0.2, centre, 0.016);
        ceilingPlane(DEPTH, BAY, xMid, centre);
        walkable.push({ x0: Math.min(xDoor, xBack) + 0.15, x1: Math.max(xDoor, xBack) - 0.15, z0: zBottom + 0.15, z1: zTop - 0.15 });
        // the doorway reaches into both the hall and the room, so a walker's whole body fits in one piece of it
        walkable.push({ x0: Math.min(xDoor - side * 0.8, xDoor + side * 0.8), x1: Math.max(xDoor - side * 0.8, xDoor + side * 0.8), z0: centre - DOOR / 2, z1: centre + DOOR / 2 });
        roomRects.push({ id: entry.id, rect: { x0: Math.min(xDoor, xBack), x1: Math.max(xDoor, xBack), z0: zBottom, z1: zTop } });
        // the room's name over its door, in the hall, and on its back wall
        const outside = label(3.4, 0.9, 768, paintSign(theme, entry.title));
        outside.mesh.position.set(xDoor - side * 0.2, DOOR_HEIGHT + 0.65, centre);
        outside.mesh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        root.add(outside.mesh);
        const inside = label(4.4, 1.1, 896, paintSign(theme, entry.title));
        inside.mesh.position.set(xBack - side * 0.17, 3.9, centre);
        inside.mesh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        root.add(inside.mesh);
        signs.push({ id: entry.id, labels: [outside, inside] });
        // a lectern and a table for each item, in slots along the room
        const count = entry.items.length;
        entry.items.forEach((item, slot) => {
            const z = zTop - ((slot + 0.5) * BAY) / count;
            const facing = (-side * Math.PI) / 2;
            // lamp over the slot
            const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), lampMaterial);
            lamp.rotation.x = Math.PI / 2;
            lamp.position.set(side * (HALL + (TABLE_DEPTH + LECTERN_DEPTH) / 2), HEIGHT - 0.01, z);
            root.add(lamp);
            // lectern: a column, a sloped top and the lesson's book
            const lecternX = side * (HALL + LECTERN_DEPTH);
            const lectern = new THREE.Group();
            lectern.position.set(lecternX, 0, z);
            lectern.rotation.y = facing;
            root.add(lectern);
            box(0.6, 0.1, 0.5, stone, 0, 0.05, 0, lectern);
            box(0.44, 0.9, 0.34, marble, 0, 0.55, 0, lectern);
            const slope = box(0.62, 0.06, 0.5, marble, 0, 1.05, 0, lectern);
            slope.rotation.x = 0.45;
            const bookMaterial = lambert(theme.paper);
            const book = box(0.46, 0.05, 0.34, bookMaterial, 0, 1.1, 0.02, lectern);
            book.rotation.x = 0.45;
            const plaque = label(1.7, 0.95, 576, paintPlaque(theme, item.n, item.title));
            plaque.mesh.position.set(lecternX - side * 0.05, 1.75, z);
            plaque.mesh.rotation.y = facing;
            root.add(plaque.mesh);
            // table: a top, four legs and a slowly turning solid above it
            const tableX = side * (HALL + TABLE_DEPTH);
            const tableMaterial = lambert(theme.stoneDark);
            box(0.75, 0.07, 1.15, tableMaterial, tableX, 0.8, z);
            for (const dx of [-0.3, 0.3])
                for (const dz of [-0.5, 0.5]) {
                    const leg = new THREE.Mesh(legGeometry, marble);
                    leg.position.set(tableX + dx, 0.39, z + dz);
                    root.add(leg);
                }
            const sheet = label(0.5, 0.7, 128, paintSheet(theme, item.n));
            sheet.mesh.rotation.x = -Math.PI / 2;
            sheet.mesh.rotation.z = facing;
            sheet.mesh.position.set(tableX, 0.841, z);
            root.add(sheet.mesh);
            const solidMaterial = lambert(theme.primaryLight, { emissive: 0x000000 });
            const solid = new THREE.Mesh(solids[index % solids.length], solidMaterial);
            solid.position.set(tableX, 1.45, z);
            root.add(solid);
            obstacles.push({ x: lecternX, z, r: 0.42 }, { x: tableX, z, r: 0.62 });
            spots.push({
                id: item.id,
                lectern: { x: lecternX, z, r: 0 },
                table: { x: tableX, z, r: 0 },
                tableMaterial,
                solidMaterial,
                bookMaterial,
                solid,
                plaque,
            });
        });
    });
    // a bay without a room on one side has a plain hall wall
    for (let bay = 0; bay < rows; bay++) {
        for (const side of [-1, 1]) {
            if (bay * 2 + (side > 0 ? 1 : 0) >= options.rooms.length)
                wallZ(side * HALL, -bay * BAY, -bay * BAY - BAY);
        }
    }
    const fits = (rect, x, z, margin) => x - margin >= rect.x0 && x + margin <= rect.x1 && z - margin >= rect.z0 && z + margin <= rect.z1;
    return {
        blocked(x, z) {
            if (!walkable.some((rect) => fits(rect, x, z, RADIUS)))
                return true;
            return obstacles.some((item) => Math.hypot(x - item.x, z - item.z) < item.r + RADIUS);
        },
        roomAt(x, z) {
            return roomRects.find(({ rect }) => x > rect.x0 && x < rect.x1 && z > rect.z0 && z < rect.z1)?.id ?? null;
        },
        stationNear(x, z) {
            let best = null;
            let bestDistance = USE_DISTANCE;
            for (const spot of spots) {
                for (const kind of ['lectern', 'table']) {
                    const distance = Math.hypot(x - spot[kind].x, z - spot[kind].z);
                    if (distance < bestDistance) {
                        bestDistance = distance;
                        best = { kind, id: spot.id };
                    }
                }
            }
            return best;
        },
        animate(seconds) {
            spots.forEach((spot, index) => {
                spot.solid.rotation.y = seconds * 0.7 + index;
                spot.solid.rotation.x = seconds * 0.35;
                spot.solid.position.y = 1.45 + Math.sin(seconds * 1.4 + index) * 0.05;
            });
        },
        setRooms(rooms) {
            for (const entry of rooms) {
                signs.find((sign) => sign.id === entry.id)?.labels.forEach((item) => item.repaint(paintSign(theme, entry.title)));
                for (const item of entry.items) {
                    spots.find((spot) => spot.id === item.id)?.plaque.repaint(paintPlaque(theme, item.n, item.title));
                }
            }
        },
        setBoard(board) {
            boardLabel.repaint(paintBoard(theme, board));
        },
        setState(state) {
            for (const spot of spots) {
                const done = !!state.tables[spot.id];
                spot.tableMaterial.color.setHex(done ? theme.primary : theme.stoneDark);
                spot.solidMaterial.color.setHex(done ? theme.primary : theme.primaryLight);
                spot.solidMaterial.emissive.setHex(done ? theme.glow : 0x000000);
                spot.bookMaterial.color.setHex(state.lecterns[spot.id] ? theme.primaryLight : theme.paper);
            }
        },
    };
}
//# sourceMappingURL=hall.js.map