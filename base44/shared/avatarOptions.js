export const AVATAR_OPTIONS = [
  { replica_id: "r8495a788aa1", name: "Lee" },
  { replica_id: "rc9cff32ceba", name: "Anna" },
  { replica_id: "rbb3ca3630f7", name: "Charlie" },
  { replica_id: "r3eedfad2a2f", name: "Celine" },
];

export function isAllowedReplica(id) {
  return AVATAR_OPTIONS.some((option) => option.replica_id === id);
}
