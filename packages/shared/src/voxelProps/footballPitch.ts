import { FOOTBALL_WIDTH_M, FOOTBALL_DEPTH_M, FOOTBALL_GOAL_Z_M, FOOTBALL_GOAL_WIDTH_M, FOOTBALL_GOAL_HEIGHT_M } from '../football.js';
import { VOXELS_PER_M as V } from './voxelGrid.js';
import type { VoxelPropDef } from './voxelPropTypes.js';
const W = FOOTBALL_WIDTH_M * V, D = FOOTBALL_DEPTH_M * V, WHITE = '#f6f6dd';
export const FOOTBALL_PITCH: VoxelPropDef = { asset: 'activity-football', label: '3v3 football pitch', group: 'Activities', size: [W, 40, D], collision: false, editorRole: 'map-component', build(g) {
        g.box(0, 0, 0, W, 1, D, (x, _, z) => { const dx = x - W / 2, dz = z - D / 2; const radius = Math.hypot(dx, dz); return x < 2 || x >= W - 2 || z < 2 || z >= D - 2 || Math.abs(dz) < 1 || Math.abs(radius - 3 * V) < 1 || ((Math.abs(dx) < 4 * V && Math.abs(Math.abs(dz) - 9 * V) < 1) || (Math.abs(Math.abs(dx) - 4 * V) < 1 && Math.abs(dz) > 9 * V)) || Math.hypot(dx, Math.abs(dz) - 10 * V) < 1.5 ? WHITE : Math.floor(z / (2 * V)) % 2 ? '#479657' : '#519f60'; });
        for (const direction of [-1, 1]) {
            const goal = D / 2 + direction * FOOTBALL_GOAL_Z_M * V, left = W / 2 - FOOTBALL_GOAL_WIDTH_M * V / 2, right = W / 2 + FOOTBALL_GOAL_WIDTH_M * V / 2, high = Math.round(FOOTBALL_GOAL_HEIGHT_M * V), back = goal + direction * V * .75;
            for (const x of [left, right])
                g.box(x, 1, Math.min(goal, back), x + 2, high, Math.max(goal, back) + 2, WHITE);
            g.box(left, high - 2, goal, right + 2, high, goal + 2, WHITE);
            for (let x = left; x <= right; x += 8)
                g.box(x, 1, back, x + 1, high, back + 1, '#d3daca');
            for (let y = 5; y < high; y += 8)
                g.box(left, y, back, right + 1, y + 1, back + 1, '#d3daca');
            g.box(left - 12, 1, goal - direction * V / 2, right + 12, 2, goal - direction * V / 2 + 1, direction > 0 ? '#3879c8' : '#e58a43');
        }
    } };
