// Which door the player faces (no 3D library: the Babylon.js world and the tests use it).
export const DOOR_REACH = 3; // metres

// The nearest door in front of the player, within DOOR_REACH. doors: world metres (wx, wz).
// yaw 0 looks along -z (right-handed, as in both 3D views).
export function doorAhead(doors, pos, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let best = null, bd = DOOR_REACH;
  for (const door of doors) {
    const vx = door.wx - pos.x, vz = door.wz - pos.z;
    const dist = Math.hypot(vx, vz);
    if (dist > bd) continue;
    if (dist > 0.6 && (vx * fx + vz * fz) / dist < 0.3) continue; // not in front
    bd = dist; best = door;
  }
  return best;
}
